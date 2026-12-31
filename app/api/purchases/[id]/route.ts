import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { applyStockMovement } from '@/lib/inventory-service'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('APPROVE'), note: z.string().optional() }),
  z.object({ action: z.literal('REJECT'), reason: z.string().min(2) }),
  z.object({ action: z.literal('ORDER') }),
  z.object({
    action: z.literal('RECEIVE'),
    paidAmount: z.number().min(0).default(0),
    serials: z.record(z.string(), z.array(z.string())).optional(),
    note: z.string().optional(),
  }),
])

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = actionSchema.parse(await req.json())
    const ctx = await requireAuth(
      body.action === 'APPROVE' || body.action === 'REJECT'
        ? 'purchase:approve'
        : 'purchase:receive'
    )

    const po = await prisma.purchaseOrder.findFirst({
      where: { id, companyId: ctx.companyId },
      include: { items: true },
    })
    if (!po) return fail('Không tìm thấy đơn mua hàng.', 404)

    if (body.action === 'APPROVE') {
      if (!['DRAFT', 'SUBMITTED', 'PENDING_APPROVAL'].includes(po.status)) {
        return fail('Trạng thái đơn hiện tại không thể duyệt.', 400)
      }
      if (po.createdById === ctx.userId && ctx.roleCode !== 'OWNER') {
        return fail('Không được tự duyệt đơn do chính mình tạo theo chính sách kiểm soát nội bộ.', 403)
      }
      const updated = await prisma.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'APPROVED', approvedById: ctx.userId, approvedAt: new Date() },
      })
      await prisma.approvalHistory.create({
        data: {
          companyId: ctx.companyId,
          entityType: 'PURCHASE_ORDER',
          entityId: po.id,
          decision: 'APPROVED',
          actorId: ctx.userId,
          actorName: ctx.userName,
          reason: body.note || null,
        },
      })
      await logAudit({ ctx, action: 'PO_APPROVE', entityType: 'PURCHASE_ORDER', entityId: po.id })
      return ok(updated)
    }

    if (body.action === 'REJECT') {
      const updated = await prisma.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'REJECTED', rejectedReason: body.reason },
      })
      await logAudit({ ctx, action: 'PO_REJECT', entityType: 'PURCHASE_ORDER', entityId: po.id, reason: body.reason })
      return ok(updated)
    }

    if (body.action === 'ORDER') {
      if (po.status !== 'APPROVED') return fail('Đơn phải được duyệt trước khi đặt nhà cung cấp.', 400)
      const updated = await prisma.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'ORDERED' },
      })
      return ok(updated)
    }

    // RECEIVE: Atomic stock-in ledger + payable debt creation
    if (!['APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED'].includes(po.status)) {
      return fail('Không thể nhập kho cho đơn ở trạng thái này.', 400)
    }

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of po.items) {
        const remaining = item.qtyOrdered - item.qtyReceived
        if (remaining <= 0) continue
        if (item.productId) {
          await applyStockMovement(tx, {
            companyId: ctx.companyId,
            branchId: po.branchId,
            warehouseId: po.warehouseId,
            productId: item.productId,
            movementType: 'PURCHASE_IN',
            qtyDelta: remaining,
            unitCost: item.unitCost,
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            referenceCode: po.poCode,
            note: `Nhập hàng từ ${po.supplierName}`,
            createdById: ctx.userId,
          })

          const snList = body.serials?.[item.id] ?? []
          for (const snRaw of snList) {
            const serialNumber = snRaw.trim().toUpperCase()
            const sn = await tx.productSerial.create({
              data: {
                companyId: ctx.companyId,
                productId: item.productId,
                warehouseId: po.warehouseId,
                serialNumber,
                status: 'IN_STOCK',
                costPrice: item.unitCost,
                supplierId: po.supplierId,
                purchaseOrderId: po.id,
              },
            })
            await tx.serialLifecycleEvent.create({
              data: {
                serialId: sn.id,
                companyId: ctx.companyId,
                eventType: 'IMPORT',
                toStatus: 'IN_STOCK',
                referenceType: 'PURCHASE_ORDER',
                referenceId: po.id,
                referenceCode: po.poCode,
                warehouseId: po.warehouseId,
                actorId: ctx.userId,
                note: `Nhập theo đơn ${po.poCode}`,
              },
            })
          }
        }
        await tx.purchaseOrderItem.update({
          where: { id: item.id },
          data: { qtyReceived: item.qtyOrdered },
        })
      }

      const paid = toBigInt(body.paidAmount)
      const debt = po.totalAmount > paid ? po.totalAmount - paid : 0n
      if (paid > 0n) {
        await tx.payment.create({
          data: {
            companyId: ctx.companyId,
            branchId: po.branchId,
            paymentCode: generateCode('PC'),
            direction: 'OUT',
            method: 'BANK_TRANSFER',
            amount: paid,
            status: 'COMPLETED',
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            referenceCode: po.poCode,
            purchaseOrderId: po.id,
            createdById: ctx.userId,
          },
        })
      }
      if (debt > 0n) {
        await tx.debtEntry.create({
          data: {
            companyId: ctx.companyId,
            branchId: po.branchId,
            type: 'PAYABLE',
            supplierId: po.supplierId,
            partyName: po.supplierName,
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            referenceCode: po.poCode,
            originalAmount: po.totalAmount,
            paidAmount: paid,
            remainingAmount: debt,
            dueDate: new Date(Date.now() + 30 * 86_400_000),
            status: paid > 0n ? 'PARTIAL' : 'OPEN',
          },
        })
      }
      return tx.purchaseOrder.update({
        where: { id: po.id },
        data: {
          status: debt === 0n ? 'COMPLETED' : 'RECEIVED',
          receivedAt: new Date(),
          paidAmount: paid,
          debtAmount: debt,
        },
      })
    })

    await logAudit({ ctx, action: 'PO_RECEIVE', entityType: 'PURCHASE_ORDER', entityId: po.id })
    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}
