import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail, handleApiError, getClientIp } from '@/lib/api'
import { checkRateLimit } from '@/lib/rate-limit'
import { WARRANTY_STATUS_LABEL } from '@/lib/state-machines'

/**
 * Safe public warranty lookup endpoint.
 * NEVER exposes customer phone, full name, address, email, or internal cost!
 */
export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    if (!checkRateLimit(`warranty-pub:${ip}`, 30, 60_000)) {
      return fail('Quá nhiều yêu cầu tra cứu. Vui lòng thử lại sau.', 429)
    }

    const code = (req.nextUrl.searchParams.get('code') || '').trim().toUpperCase()
    if (!code || code.length < 4) {
      return fail('Vui lòng nhập mã bảo hành hoặc số serial hợp lệ.', 400)
    }

    const ticket = await prisma.warrantyTicket.findFirst({
      where: { OR: [{ warrantyCode: code }, { serialNumber: code }] },
      select: {
        warrantyCode: true,
        productName: true,
        serialNumber: true,
        replacementSerialNumber: true,
        status: true,
        warrantyEndAt: true,
        receivedAt: true,
        completedAt: true,
        company: { select: { name: true } },
      },
    })

    if (!ticket) return fail('Không tìm thấy thông tin bảo hành cho mã này.', 404)

    return ok({
      warrantyCode: ticket.warrantyCode,
      companyName: ticket.company.name,
      productName: ticket.productName,
      serialNumber: ticket.serialNumber,
      replacementSerialNumber: ticket.replacementSerialNumber,
      status: ticket.status,
      statusLabel: WARRANTY_STATUS_LABEL[ticket.status] ?? ticket.status,
      warrantyEndAt: ticket.warrantyEndAt,
      receivedAt: ticket.receivedAt,
      completedAt: ticket.completedAt,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
