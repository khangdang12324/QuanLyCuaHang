import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('warranty:manage')
    const q = (req.nextUrl.searchParams.get('q') || '').trim()
    const status = req.nextUrl.searchParams.get('status') || undefined

    const items = await prisma.warrantyTicket.findMany({
      where: {
        companyId: ctx.companyId,
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { warrantyCode: { contains: q } },
                { serialNumber: { contains: q } },
                { customerPhone: { contains: q } },
                { invoiceCode: { contains: q } },
              ],
            }
          : {}),
      },
      include: {
        branch: { select: { name: true } },
        supplier: { select: { name: true } },
        history: { orderBy: { createdAt: 'desc' }, take: 15 },
      },
      orderBy: { receivedAt: 'desc' },
      take: 100,
    })

    return ok({ items })
  } catch (err) {
    return handleApiError(err)
  }
}

const createSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().min(8),
  productName: z.string().min(1),
  serialNumber: z.string().optional(),
  invoiceCode: z.string().optional(),
  serviceType: z.enum(['STORE', 'SUPPLIER', 'PARTNER']).default('STORE'),
  issue: z.string().min(2),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('warranty:manage')
    const body = createSchema.parse(await req.json())
    const branch = await prisma.branch.findFirst({ where: { companyId: ctx.companyId, isActive: true } })
    if (!branch) return fail('Không tìm thấy chi nhánh.', 400)

    const serial = body.serialNumber
      ? await prisma.productSerial.findFirst({ where: { companyId: ctx.companyId, serialNumber: body.serialNumber.trim().toUpperCase() } })
      : null

    const code = generateCode('BH')
    const created = await prisma.warrantyTicket.create({
      data: {
        warrantyCode: code,
        companyId: ctx.companyId,
        branchId: branch.id,
        customerName: body.customerName.trim(),
        customerPhone: body.customerPhone.trim(),
        productId: serial?.productId ?? null,
        productName: body.productName.trim(),
        serialId: serial?.id ?? null,
        serialNumber: body.serialNumber?.trim().toUpperCase() || null,
        invoiceCode: body.invoiceCode || null,
        warrantyEndAt: serial?.warrantyEndAt ?? null,
        serviceType: body.serviceType,
        status: 'RECEIVED',
        issue: body.issue.trim(),
        history: {
          create: [{ toStatus: 'RECEIVED', actorId: ctx.userId, actorName: ctx.userName, note: `Tiếp nhận bảo hành ${code}` }],
        },
      },
    })

    await logAudit({ ctx, action: 'WARRANTY_CREATE', entityType: 'WARRANTY', entityId: created.id, after: { warrantyCode: code } })
    return ok(created, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
