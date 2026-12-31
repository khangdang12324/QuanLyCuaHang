import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { canTransitionB2B, B2B_STATUS_LABEL } from '@/lib/state-machines'
import { createNotification, logAudit } from '@/lib/audit'
import { generateCode } from '@/lib/format'

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('TRANSITION'),
    toStatus: z.string(),
    reason: z.string().optional(),
    shippingTracking: z.string().optional(),
    expectedVersion: z.number().int().optional(),
  }),
  z.object({
    action: z.literal('MESSAGE'),
    body: z.string().min(1).max(2000),
    isInternal: z.boolean().default(false),
  }),
  z.object({
    action: z.literal('MARK_READ'),
  }),
])

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = actionSchema.parse(await req.json())
    const ctx = await requireAuth(body.action === 'TRANSITION' ? 'b2b:approve' : 'b2b:view')

    const tx = await prisma.businessTransaction.findFirst({
      where: {
        id,
        OR: [{ senderCompanyId: ctx.companyId }, { receiverCompanyId: ctx.companyId }],
      },
      include: { items: true, senderCompany: true, receiverCompany: true },
    })
    if (!tx) return fail('Không tìm thấy giao dịch B2B hoặc bạn không có quyền truy cập.', 404)

    const isSender = tx.senderCompanyId === ctx.companyId
    const otherCompanyId = isSender ? tx.receiverCompanyId : tx.senderCompanyId

    if (body.action === 'MARK_READ') {
      await prisma.businessTransaction.update({
        where: { id: tx.id },
        data: isSender ? { senderRead: true } : { receiverRead: true },
      })
      return ok({ read: true })
    }

    if (body.action === 'MESSAGE') {
      const msg = await prisma.transactionMessage.create({
        data: {
          transactionId: tx.id,
          authorCompanyId: ctx.companyId,
          authorUserId: ctx.userId,
          authorName: `${ctx.userName} (${ctx.companyName})`,
          body: body.body.trim(),
          isInternal: body.isInternal,
        },
      })
      if (!body.isInternal) {
        await createNotification({
          companyId: otherCompanyId,
          type: 'b2b.message',
          title: `Bình luận mới trên ${tx.txCode}`,
          body: body.body.slice(0, 120),
          link: '/b2b',
          entityType: 'B2B_TRANSACTION',
          entityId: tx.id,
        })
      }
      return ok(msg, 201)
    }

    // Strict State Machine + Optimistic Lock check
    if (body.expectedVersion !== undefined && tx.version !== body.expectedVersion) {
      return fail('Giao dịch vừa được cập nhật bởi người khác. Vui lòng tải lại trang.', 409)
    }
    if (!canTransitionB2B(tx.status, body.toStatus)) {
      return fail(
        `Không thể chuyển trạng thái từ "${B2B_STATUS_LABEL[tx.status] ?? tx.status}" sang "${B2B_STATUS_LABEL[body.toStatus] ?? body.toStatus}".`,
        400
      )
    }
    if (['REJECTED', 'REVISION_REQUESTED', 'CANCELLED'].includes(body.toStatus) && !body.reason?.trim()) {
      return fail('Vui lòng nhập lý do.', 400)
    }
    // Only receiver approves/rejects/ships; sender submits/cancels/confirms received
    if (['APPROVED', 'PARTIALLY_APPROVED', 'REJECTED', 'REVISION_REQUESTED', 'SHIPPED', 'PARTIALLY_SHIPPED'].includes(body.toStatus) && isSender) {
      return fail('Chỉ doanh nghiệp nhận đơn mới có quyền thực hiện thao tác này.', 403)
    }

    const updated = await prisma.$transaction(async (trx) => {
      // Atomic optimistic lock update
      const res = await trx.businessTransaction.updateMany({
        where: { id: tx.id, version: tx.version },
        data: {
          status: body.toStatus,
          version: { increment: 1 },
          ...(body.toStatus === 'APPROVED' ? { approvedAt: new Date() } : {}),
          ...(body.toStatus === 'REJECTED' ? { rejectedAt: new Date(), rejectReason: body.reason || null } : {}),
          ...(body.toStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
          ...(body.shippingTracking ? { shippingTracking: body.shippingTracking } : {}),
          ...(isSender ? { receiverRead: false } : { senderRead: false }),
        },
      })
      if (res.count === 0) {
        throw new Error('BUSINESS: Giao dịch vừa bị thay đổi đồng thời. Vui lòng tải lại.')
      }

      // Sync approved/shipped/received quantities (NOTE: does NOT auto-adjust warehouse stock!)
      if (body.toStatus === 'APPROVED') {
        for (const item of tx.items) {
          await trx.businessTransactionItem.update({
            where: { id: item.id },
            data: { qtyApproved: item.qtyRequested },
          })
        }
        // Automatically link PurchaseOrder (buyer) & SalesOrder (seller) with sharedRef if not linked yet
        if (!tx.linkedPurchaseOrderId) {
          const buyerWh = await trx.warehouse.findFirst({ where: { companyId: tx.senderCompanyId, isDefault: true } })
            || await trx.warehouse.findFirst({ where: { companyId: tx.senderCompanyId } })
          if (buyerWh) {
            const po = await trx.purchaseOrder.create({
              data: {
                companyId: tx.senderCompanyId,
                branchId: buyerWh.branchId,
                warehouseId: buyerWh.id,
                poCode: generateCode('PO'),
                supplierName: tx.receiverCompany.name,
                status: 'APPROVED',
                subtotal: tx.subtotal,
                totalAmount: tx.totalAmount,
                linkedB2BId: tx.id,
                note: `Liên kết giao dịch B2B ${tx.sharedRef}`,
                approvedAt: new Date(),
                items: {
                  create: tx.items.map((it) => ({
                    sku: it.sku,
                    name: it.name,
                    unit: it.unit,
                    qtyOrdered: it.qtyRequested,
                    unitCost: it.unitPrice,
                    lineTotal: it.lineTotal,
                  })),
                },
              },
            })
            await trx.businessTransaction.update({ where: { id: tx.id }, data: { linkedPurchaseOrderId: po.id } })
          }
        }
      }
      if (body.toStatus === 'SHIPPED') {
        for (const item of tx.items) {
          await trx.businessTransactionItem.update({
            where: { id: item.id },
            data: { qtyShipped: item.qtyApproved || item.qtyRequested },
          })
        }
      }
      if (body.toStatus === 'RECEIVED' || body.toStatus === 'COMPLETED') {
        for (const item of tx.items) {
          await trx.businessTransactionItem.update({
            where: { id: item.id },
            data: { qtyReceived: item.qtyShipped || item.qtyApproved || item.qtyRequested },
          })
        }
      }

      await trx.transactionStatusHistory.create({
        data: {
          transactionId: tx.id,
          fromStatus: tx.status,
          toStatus: body.toStatus,
          actorCompanyId: ctx.companyId,
          actorUserId: ctx.userId,
          actorName: `${ctx.userName} (${ctx.companyName})`,
          reason: body.reason || null,
        },
      })

      return trx.businessTransaction.findUnique({
        where: { id: tx.id },
        include: { items: true, history: { orderBy: { createdAt: 'desc' } } },
      })
    })

    await createNotification({
      companyId: otherCompanyId,
      type: `b2b.${body.toStatus.toLowerCase()}`,
      title: `${tx.txCode} → ${B2B_STATUS_LABEL[body.toStatus] ?? body.toStatus}`,
      body: body.reason || `${ctx.companyName} đã cập nhật trạng thái đơn ${tx.txCode}.`,
      link: '/b2b',
      entityType: 'B2B_TRANSACTION',
      entityId: tx.id,
    })

    await logAudit({
      ctx,
      action: `B2B_${body.toStatus}`,
      entityType: 'B2B_TRANSACTION',
      entityId: tx.id,
      before: { status: tx.status },
      after: { status: body.toStatus },
      reason: body.reason,
    })

    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}
