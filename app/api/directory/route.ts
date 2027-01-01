import { NextRequest } from 'next/server'
import { z } from 'zod'
import QRCode from 'qrcode'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { createNotification, logAudit } from '@/lib/audit'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth()
    const q = (req.nextUrl.searchParams.get('q') || '').trim()
    const region = req.nextUrl.searchParams.get('region') || undefined
    const industry = req.nextUrl.searchParams.get('industry') || undefined

    const [companies, connections, myCompany] = await Promise.all([
      prisma.company.findMany({
        where: {
          isPublicInDirectory: true,
          isActive: true,
          id: { not: ctx.companyId },
          ...(region ? { region } : {}),
          ...(industry ? { industry } : {}),
          ...(q
            ? {
                OR: [
                  { name: { contains: q } },
                  { companyCode: { contains: q } },
                  { taxCode: { contains: q } },
                  { industry: { contains: q } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          companyCode: true,
          name: true,
          legalName: true,
          taxCode: true,
          industry: true,
          region: true,
          address: true,
          phone: true,
          email: true,
          website: true,
          representative: true,
          description: true,
          publicFieldsJson: true,
          // NEVER expose internal costs, profits, bank accounts, or staff lists!
        },
        orderBy: { name: 'asc' },
      }),
      prisma.companyConnection.findMany({
        where: {
          OR: [{ requesterId: ctx.companyId }, { targetId: ctx.companyId }],
        },
        include: {
          requester: { select: { id: true, companyCode: true, name: true, region: true } },
          target: { select: { id: true, companyCode: true, name: true, region: true } },
        },
      }),
      prisma.company.findUnique({
        where: { id: ctx.companyId },
        select: { id: true, companyCode: true, name: true, taxCode: true, region: true, industry: true, isPublicInDirectory: true },
      }),
    ])

    // Apply each company's privacy visibility rules
    const publicProfiles = companies.map((c) => {
      let flags: Record<string, boolean> = {}
      try {
        flags = JSON.parse(c.publicFieldsJson || '{}')
      } catch {
        flags = {}
      }
      const conn = connections.find(
        (x) =>
          (x.requesterId === ctx.companyId && x.targetId === c.id) ||
          (x.targetId === ctx.companyId && x.requesterId === c.id)
      )
      return {
        id: c.id,
        companyCode: c.companyCode,
        name: c.name,
        legalName: c.legalName,
        industry: c.industry,
        region: c.region,
        description: c.description,
        taxCode: flags.taxCode !== false ? c.taxCode : null,
        address: flags.address !== false ? c.address : null,
        phone: flags.phone !== false ? c.phone : null,
        email: flags.email !== false ? c.email : null,
        representative: flags.representative ? c.representative : null,
        website: c.website,
        connection: conn
          ? { id: conn.id, status: conn.status, direction: conn.requesterId === ctx.companyId ? 'OUT' : 'IN' }
          : null,
      }
    })

    const qrCode = myCompany
      ? await QRCode.toDataURL(`ERP_COMPANY:${myCompany.companyCode}`, { width: 180, margin: 1 })
      : null

    return ok({ myCompany, qrCode, companies: publicProfiles, connections })
  } catch (err) {
    return handleApiError(err)
  }
}

const connActionSchema = z.object({
  action: z.enum(['CONNECT', 'ACCEPT', 'REJECT', 'BLOCK', 'DISCONNECT']),
  targetCompanyId: z.string().optional(),
  connectionId: z.string().optional(),
  note: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('directory:manage')
    const body = connActionSchema.parse(await req.json())

    if (body.action === 'CONNECT') {
      if (!body.targetCompanyId || body.targetCompanyId === ctx.companyId) {
        return fail('Doanh nghiệp đích không hợp lệ.', 400)
      }
      const target = await prisma.company.findFirst({ where: { id: body.targetCompanyId, isPublicInDirectory: true, isActive: true } })
      if (!target) return fail('Không tìm thấy hồ sơ doanh nghiệp.', 404)

      const existing = await prisma.companyConnection.findFirst({
        where: {
          OR: [
            { requesterId: ctx.companyId, targetId: target.id },
            { requesterId: target.id, targetId: ctx.companyId },
          ],
        },
      })
      if (existing && ['PENDING', 'ACCEPTED', 'BLOCKED'].includes(existing.status)) {
        return fail(`Đã tồn tại trạng thái kết nối: ${existing.status}.`, 409)
      }

      const conn = existing
        ? await prisma.companyConnection.update({
            where: { id: existing.id },
            data: { requesterId: ctx.companyId, targetId: target.id, status: 'PENDING', note: body.note || null },
          })
        : await prisma.companyConnection.create({
            data: { requesterId: ctx.companyId, targetId: target.id, status: 'PENDING', note: body.note || null },
          })

      await createNotification({
        companyId: target.id,
        type: 'company.connection_requested',
        title: `Lời mời kết nối từ ${ctx.companyName}`,
        body: body.note || `${ctx.companyName} muốn kết nối đối tác B2B với doanh nghiệp bạn.`,
        link: '/directory',
        entityType: 'COMPANY_CONNECTION',
        entityId: conn.id,
      })
      await logAudit({ ctx, action: 'COMPANY_CONNECT_REQUEST', entityType: 'COMPANY_CONNECTION', entityId: conn.id, after: { targetCompanyId: target.id } })
      return ok(conn, 201)
    }

    if (!body.connectionId) return fail('Thiếu connectionId.', 400)
    const conn = await prisma.companyConnection.findFirst({
      where: {
        id: body.connectionId,
        OR: [{ requesterId: ctx.companyId }, { targetId: ctx.companyId }],
      },
    })
    if (!conn) return fail('Không tìm thấy kết nối.', 404)

    if ((body.action === 'ACCEPT' || body.action === 'REJECT') && conn.targetId !== ctx.companyId) {
      return fail('Chỉ doanh nghiệp nhận lời mời mới được chấp nhận hoặc từ chối.', 403)
    }

    const statusMap = {
      ACCEPT: 'ACCEPTED',
      REJECT: 'REJECTED',
      BLOCK: 'BLOCKED',
      DISCONNECT: 'DISCONNECTED',
    } as const
    const updated = await prisma.companyConnection.update({
      where: { id: conn.id },
      data: { status: statusMap[body.action], respondedAt: new Date() },
    })
    await logAudit({ ctx, action: `COMPANY_CONNECT_${body.action}`, entityType: 'COMPANY_CONNECTION', entityId: conn.id })
    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}
