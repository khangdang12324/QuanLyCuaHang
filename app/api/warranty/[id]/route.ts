import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { canTransitionWarranty, WARRANTY_STATUS_LABEL } from '@/lib/state-machines'
import { logAudit } from '@/lib/audit'

const patchSchema = z.object({
  status: z.string(),
  resolution: z.string().optional(),
  replacementSerialNumber: z.string().optional(),
  shippingTracking: z.string().optional(),
  note: z.string().optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = patchSchema.parse(await req.json())
    const ctx = await requireAuth('warranty:manage')

    const ticket = await prisma.warrantyTicket.findFirst({ where: { id, companyId: ctx.companyId } })
    if (!ticket) return fail('Không tìm thấy phiếu bảo hành.', 404)

    if (body.status !== ticket.status && !canTransitionWarranty(ticket.status, body.status)) {
      return fail(
        `Không thể chuyển trạng thái bảo hành từ "${WARRANTY_STATUS_LABEL[ticket.status] ?? ticket.status}" sang "${WARRANTY_STATUS_LABEL[body.status] ?? body.status}".`,
        400
      )
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.warrantyHistory.create({
        data: {
          warrantyTicketId: ticket.id,
          fromStatus: ticket.status,
          toStatus: body.status,
          actorId: ctx.userId,
          actorName: ctx.userName,
          note: body.note || body.resolution || null,
        },
      })
      return tx.warrantyTicket.update({
        where: { id: ticket.id },
        data: {
          status: body.status,
          ...(body.resolution !== undefined ? { resolution: body.resolution } : {}),
          ...(body.replacementSerialNumber ? { replacementSerialNumber: body.replacementSerialNumber.trim().toUpperCase() } : {}),
          ...(body.shippingTracking !== undefined ? { shippingTracking: body.shippingTracking } : {}),
          ...(body.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
        },
      })
    })

    await logAudit({ ctx, action: 'WARRANTY_UPDATE', entityType: 'WARRANTY', entityId: ticket.id, after: { status: body.status } })
    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}
