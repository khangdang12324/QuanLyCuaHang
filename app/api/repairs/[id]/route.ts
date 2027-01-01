import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { canTransitionRepair, REPAIR_STATUS_LABEL } from '@/lib/state-machines'
import { logAudit } from '@/lib/audit'
import { applyStockMovement } from '@/lib/inventory-service'
import { toBigInt } from '@/lib/money'

const patchSchema = z.object({
  status: z.string().optional(),
  technicianId: z.string().nullable().optional(),
  laborFee: z.number().min(0).optional(),
  discountAmount: z.number().min(0).optional(),
  diagnosticsNote: z.string().optional(),
  internalNote: z.string().optional(),
  checklist: z.record(z.string(), z.string()).optional(),
  quoteApproved: z.boolean().nullable().optional(),
  logContent: z.string().optional(),
  addPart: z
    .object({
      productId: z.string().optional().nullable(),
      name: z.string().min(1),
      qty: z.number().int().positive(),
      unitPrice: z.number().min(0),
      issueStock: z.boolean().default(true),
    })
    .optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = patchSchema.parse(await req.json())
    const ctx = await requireAuth(body.status === 'CANCELLED' ? 'repair:cancel' : 'repair:edit')

    const ticket = await prisma.repairTicket.findFirst({
      where: { id, companyId: ctx.companyId },
      include: { parts: true },
    })
    if (!ticket) return fail('Không tìm thấy phiếu sửa chữa.', 404)

    if (body.status && body.status !== ticket.status) {
      if (!canTransitionRepair(ticket.status, body.status)) {
        return fail(
          `Không thể chuyển trạng thái từ "${REPAIR_STATUS_LABEL[ticket.status] ?? ticket.status}" sang "${REPAIR_STATUS_LABEL[body.status] ?? body.status}".`,
          400
        )
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      let extraPartsFee = 0n
      if (body.addPart) {
        let unitCost = 0n
        let code: string | null = null
        let stockIssued = false
        let name = body.addPart.name.trim()
        let unitPrice = toBigInt(body.addPart.unitPrice)

        if (body.addPart.productId) {
          const prod = await tx.product.findFirst({ where: { id: body.addPart.productId, companyId: ctx.companyId } })
          if (!prod) throw new Error('BUSINESS: Linh kiện không thuộc công ty.')
          code = prod.sku
          name = prod.name
          unitPrice = prod.retailPrice
          unitCost = prod.costPrice

          if (body.addPart.issueStock && !prod.isService && ticket.warehouseId) {
            const mv = await applyStockMovement(tx, {
              companyId: ctx.companyId,
              branchId: ticket.branchId,
              warehouseId: ticket.warehouseId,
              productId: prod.id,
              movementType: 'REPAIR_PART_OUT',
              qtyDelta: -body.addPart.qty,
              referenceType: 'REPAIR_TICKET',
              referenceId: ticket.id,
              referenceCode: ticket.ticketCode,
              note: `Xuất linh kiện sửa chữa ${ticket.ticketCode}`,
              createdById: ctx.userId,
            })
            unitCost = mv.unitCostUsed
            stockIssued = true
          }
        }

        const totalPrice = unitPrice * BigInt(body.addPart.qty)
        extraPartsFee = totalPrice
        await tx.repairPart.create({
          data: {
            ticketId: ticket.id,
            productId: body.addPart.productId || null,
            code,
            name,
            qty: body.addPart.qty,
            unitCost,
            unitPrice,
            totalPrice,
            stockIssued,
          },
        })
        await tx.repairLog.create({
          data: {
            ticketId: ticket.id,
            authorId: ctx.userId,
            authorName: ctx.userName,
            logType: 'PART_USED',
            content: `Thêm linh kiện: ${name} × ${body.addPart.qty}${stockIssued ? ' (đã xuất kho)' : ''}`,
          },
        })
      }

      const nextLabor = body.laborFee !== undefined ? toBigInt(body.laborFee) : ticket.laborFee
      const nextParts = ticket.partsFee + extraPartsFee
      const nextDiscount = body.discountAmount !== undefined ? toBigInt(body.discountAmount) : ticket.discountAmount
      const nextTotal = nextLabor + nextParts - nextDiscount

      if (body.status && body.status !== ticket.status) {
        await tx.repairLog.create({
          data: {
            ticketId: ticket.id,
            authorId: ctx.userId,
            authorName: ctx.userName,
            logType: 'STATUS_CHANGE',
            content: `Chuyển trạng thái: ${REPAIR_STATUS_LABEL[ticket.status] ?? ticket.status} → ${REPAIR_STATUS_LABEL[body.status] ?? body.status}`,
          },
        })
      }
      if (body.logContent?.trim()) {
        await tx.repairLog.create({
          data: {
            ticketId: ticket.id,
            authorId: ctx.userId,
            authorName: ctx.userName,
            logType: 'DIAGNOSIS',
            content: body.logContent.trim(),
          },
        })
      }

      return tx.repairTicket.update({
        where: { id: ticket.id },
        data: {
          ...(body.status ? { status: body.status } : {}),
          ...(body.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
          ...(body.status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
          ...(body.technicianId !== undefined ? { technicianId: body.technicianId } : {}),
          ...(body.diagnosticsNote !== undefined ? { diagnosticsNote: body.diagnosticsNote } : {}),
          ...(body.internalNote !== undefined ? { internalNote: body.internalNote } : {}),
          ...(body.checklist ? { checklistJson: JSON.stringify(body.checklist) } : {}),
          ...(body.quoteApproved !== undefined ? { quoteApproved: body.quoteApproved } : {}),
          laborFee: nextLabor,
          partsFee: nextParts,
          discountAmount: nextDiscount,
          totalAmount: nextTotal > 0n ? nextTotal : 0n,
        },
        include: {
          technician: { select: { id: true, name: true } },
          branch: { select: { name: true } },
          parts: true,
          logs: { orderBy: { createdAt: 'desc' }, take: 30 },
        },
      })
    })

    await logAudit({ ctx, action: 'REPAIR_UPDATE', entityType: 'REPAIR_TICKET', entityId: ticket.id, before: { status: ticket.status }, after: { status: updated.status } })
    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}
