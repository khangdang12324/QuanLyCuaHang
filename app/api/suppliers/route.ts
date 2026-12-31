import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('crm:view')
    const q = (req.nextUrl.searchParams.get('q') || '').trim()

    const items = await prisma.supplier.findMany({
      where: {
        companyId: ctx.companyId,
        deletedAt: null,
        ...(q
          ? { OR: [{ name: { contains: q } }, { code: { contains: q } }, { phone: { contains: q } }, { taxCode: { contains: q } }] }
          : {}),
      },
      include: { _count: { select: { purchaseOrders: true, products: true } } },
      orderBy: { name: 'asc' },
    })
    return ok({ items })
  } catch (err) {
    return handleApiError(err)
  }
}

const createSchema = z.object({
  name: z.string().min(1),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  address: z.string().optional(),
  taxCode: z.string().optional(),
  paymentTermDays: z.number().int().min(0).max(365).default(30),
  notes: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('crm:manage')
    const body = createSchema.parse(await req.json())
    const code = generateCode('NCC')
    const created = await prisma.supplier.create({
      data: {
        companyId: ctx.companyId,
        code,
        name: body.name.trim(),
        contactName: body.contactName || null,
        phone: body.phone || null,
        email: body.email || null,
        address: body.address || null,
        taxCode: body.taxCode || null,
        paymentTermDays: body.paymentTermDays,
        notes: body.notes || null,
      },
    })
    await logAudit({ ctx, action: 'SUPPLIER_CREATE', entityType: 'SUPPLIER', entityId: created.id, after: { code, name: created.name } })
    return ok(created, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
