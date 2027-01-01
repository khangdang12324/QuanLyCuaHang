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
  z.object({
    action: z.literal('COLLECT_PAYMENT'),
    method: z.enum(['CASH', 'BANK_TRANSFER', 'QR', 'CARD']),
    amount: z.number().positive(),
    bankRef: z.string().optional(),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal('RETURN'),
    reason: z.string().min(2, 'Vui lòng nhập lý do trả hàng'),
    restock: z.boolean().default(true),
  }),
  z.object({
    action: z.literal('CANCEL'),
    reason: z.string().min(2, 'Vui lòng nhập lý do hủy đơn'),
  }),
])

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = actionSchema.parse(await req.json())
    const ctx = await requireAuth(
      body.action === 'COLLECT_PAYMENT' ? 'sales:create' : 'sales:cancel'
    )

    const order = await prisma.salesOrder.findFirst({
      where: { id, companyId: ctx.companyId },
      include: { items: true },
    })
    if (!order) return fail('Không tìm thấy đơn bán hàng.', 404)

    if (body.action === 'COLLECT_PAYMENT') {
      const amt = toBigInt(body.amount)
      if (order.status === 'CANCELLED' || order.status === 'RETURNED') {
        return fail('Không thể thu tiền cho đơn đã hủy hoặc hoàn trả.', 400)
      }
      if (amt > order.debtAmount) {
        return fail(`Số tiền thu vượt quá công nợ còn lại (${Number(order.debtAmount).toLocaleString('vi-VN')} ₫).`, 400)
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextPaid = order.paidAmount + amt
        const nextDebt = order.totalAmount - nextPaid
        const nextStatus = nextDebt === 0n ? 'PAID' : 'PARTIAL'

        await tx.payment.create({
          data: {
            companyId: ctx.companyId,
            branchId: order.branchId,
            paymentCode: generateCode('PT'),
            direction: 'IN',
            method: body.method,
            amount: amt,
            status: 'COMPLETED',
            referenceType: 'SALES_ORDER',
            referenceId: order.id,
            referenceCode: order.orderCode,
            salesOrderId: order.id,
            bankRef: body.bankRef || null,
            note: body.note || null,
            createdById: ctx.userId,
          },
        })

        const so = await tx.salesOrder.update({
          where: { id: order.id },
          data: { paidAmount: nextPaid, debtAmount: nextDebt, paymentStatus: nextStatus },
        })

        await tx.debtEntry.updateMany({
          where: { companyId: ctx.companyId, referenceType: 'SALES_ORDER', referenceId: order.id },
          data: {
            paidAmount: nextPaid,
            remainingAmount: nextDebt,
            status: nextDebt === 0n ? 'PAID' : 'PARTIAL',
          },
        })

        if (order.customerId) {
          await tx.customer.updateMany({
            where: { id: order.customerId, companyId: ctx.companyId },
            data: { debtBalance: { decrement: amt } },
          })
        }
        return so
      })

      await logAudit({ ctx, action: 'SALES_PAYMENT_COLLECT', entityType: 'SALES_ORDER', entityId: order.id, after: { amount: Number(amt) } })
      return ok(updated)
    }

    if (body.action === 'RETURN') {
      if (order.status === 'RETURNED' || order.status === 'CANCELLED') {
        return fail('Đơn hàng đã ở trạng thái hoàn trả hoặc đã hủy.', 400)
      }
      const updated = await prisma.$transaction(async (tx) => {
        if (body.restock) {
          for (const it of order.items) {
            if (it.productId) {
              await applyStockMovement(tx, {
                companyId: ctx.companyId,
                branchId: order.branchId,
                warehouseId: order.warehouseId,
                productId: it.productId,
                movementType: 'RETURN_IN',
                qtyDelta: it.qty,
                unitCost: it.unitCost,
                referenceType: 'RETURN_ORDER',
                referenceCode: order.orderCode,
                note: `Trả hàng: ${body.reason}`,
                createdById: ctx.userId,
              })
            }
            const serials: string[] = JSON.parse(it.serialsJson || '[]')
            if (serials.length > 0) {
              await tx.productSerial.updateMany({
                where: { companyId: ctx.companyId, serialNumber: { in: serials } },
                data: { status: 'RETURNED', salesOrderId: null },
              })
            }
          }
        }
        await tx.returnOrder.create({
          data: {
            companyId: ctx.companyId,
            branchId: order.branchId,
            warehouseId: order.warehouseId,
            returnCode: generateCode('TH'),
            type: 'CUSTOMER_RETURN',
            salesOrderId: order.id,
            totalAmount: order.totalAmount,
            refundAmount: order.paidAmount,
            status: 'COMPLETED',
            reason: body.reason,
            createdById: ctx.userId,
          },
        })
        await tx.debtEntry.updateMany({
          where: { companyId: ctx.companyId, referenceType: 'SALES_ORDER', referenceId: order.id },
          data: { status: 'VOIDED', remainingAmount: 0n },
        })
        return tx.salesOrder.update({
          where: { id: order.id },
          data: { status: 'RETURNED', paymentStatus: 'REFUNDED', debtAmount: 0n, cancelReason: body.reason },
        })
      })
      await logAudit({ ctx, action: 'SALES_ORDER_RETURN', entityType: 'SALES_ORDER', entityId: order.id, reason: body.reason })
      return ok(updated)
    }

    // CANCEL
    if (order.status === 'COMPLETED' && order.paidAmount > 0n) {
      return fail('Không thể hủy đơn đã hoàn tất & đã thu tiền. Vui lòng dùng nghiệp vụ Trả hàng / Hoàn tiền.', 400)
    }
    const updated = await prisma.salesOrder.update({
      where: { id: order.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: body.reason, debtAmount: 0n },
    })
    await logAudit({ ctx, action: 'SALES_ORDER_CANCEL', entityType: 'SALES_ORDER', entityId: order.id, reason: body.reason })
    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}
