import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError, getPaginationParams } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('crm:view')
    const url = req.nextUrl
    const { page, pageSize, skip } = getPaginationParams(url)
    const q = (url.searchParams.get('q') || '').trim()
    const group = url.searchParams.get('group') || undefined

    const where = {
      companyId: ctx.companyId,
      deletedAt: null,
      ...(group ? { customerGroup: group } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { phone: { contains: q } },
              { code: { contains: q } },
              { email: { contains: q } },
            ],
          }
        : {}),
    }

    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        include: {
          _count: { select: { salesOrders: true, repairTickets: true, warrantyJobs: true } },
        },
        orderBy: { totalSpent: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.customer.count({ where }),
    ])

    // Detect duplicate phone numbers for controlled merge notice
    const phoneCounts = new Map<string, number>()
    for (const c of items) {
      phoneCounts.set(c.phone, (phoneCounts.get(c.phone) ?? 0) + 1)
    }

    return ok({
      items: items.map((c) => ({ ...c, duplicatePhone: (phoneCounts.get(c.phone) ?? 0) > 1 })),
      meta: { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

const createSchema = z.object({
  name: z.string().min(1).max(150),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  customerGroup: z.enum(['NEW', 'LOYAL', 'VIP', 'BUSINESS', 'WHOLESALE', 'DEBT']).default('NEW'),
  companyName: z.string().optional(),
  taxCode: z.string().optional(),
  notes: z.string().optional(),
  marketingOptIn: z.boolean().default(false),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('crm:manage')
    const body = createSchema.parse(await req.json())

    const existing = await prisma.customer.findFirst({
      where: { companyId: ctx.companyId, phone: body.phone.trim(), deletedAt: null },
    })
    if (existing) {
      return fail(`Số điện thoại này đã tồn tại ở khách hàng ${existing.code} (${existing.name}).`, 409)
    }

    const code = generateCode('KH')
    const created = await prisma.customer.create({
      data: {
        companyId: ctx.companyId,
        code,
        name: body.name.trim(),
        phone: body.phone.trim(),
        email: body.email || null,
        address: body.address || null,
        customerGroup: body.customerGroup,
        companyName: body.companyName || null,
        taxCode: body.taxCode || null,
        notes: body.notes || null,
        marketingOptIn: body.marketingOptIn,
      },
    })
    await logAudit({ ctx, action: 'CUSTOMER_CREATE', entityType: 'CUSTOMER', entityId: created.id, after: { code, name: created.name } })
    return ok(created, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
