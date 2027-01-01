import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, fail, handleApiError, getPaginationParams } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { toBigInt } from '@/lib/money'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('products:view')
    const url = req.nextUrl
    const { page, pageSize, skip } = getPaginationParams(url)
    const q = (url.searchParams.get('q') || '').trim()
    const status = url.searchParams.get('status') || undefined
    const productId = url.searchParams.get('productId') || undefined
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')

    const where = {
      companyId: ctx.companyId,
      ...(status ? { status } : {}),
      ...(productId ? { productId } : {}),
      ...(q
        ? {
            OR: [
              { serialNumber: { contains: q } },
              { product: { name: { contains: q } } },
              { product: { sku: { contains: q } } },
            ],
          }
        : {}),
    }

    const [items, total] = await Promise.all([
      prisma.productSerial.findMany({
        where,
        include: {
          product: { select: { id: true, sku: true, name: true, warrantyMonths: true } },
          warehouse: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true, phone: true } },
          supplier: { select: { id: true, name: true } },
          events: { orderBy: { createdAt: 'desc' }, take: 20 },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.productSerial.count({ where }),
    ])

    const sanitized = items.map((s) => ({
      ...s,
      costPrice: canSeeCost ? Number(s.costPrice) : null,
    }))

    return ok({ items: sanitized, meta: { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } })
  } catch (err) {
    return handleApiError(err)
  }
}

const createSerialSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  serialNumber: z.string().min(2).max(120),
  costPrice: z.number().min(0).optional(),
  note: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('inventory:manage')
    const body = createSerialSchema.parse(await req.json())

    const [product, wh] = await Promise.all([
      prisma.product.findFirst({ where: { id: body.productId, companyId: ctx.companyId, deletedAt: null } }),
      prisma.warehouse.findFirst({ where: { id: body.warehouseId, companyId: ctx.companyId } }),
    ])
    if (!product || !wh) return fail('Sản phẩm hoặc kho không tồn tại trong công ty.', 404)

    const serial = await prisma.$transaction(async (tx) => {
      const sn = await tx.productSerial.create({
        data: {
          companyId: ctx.companyId,
          productId: product.id,
          warehouseId: wh.id,
          serialNumber: body.serialNumber.trim().toUpperCase(),
          status: 'IN_STOCK',
          costPrice: body.costPrice !== undefined ? toBigInt(body.costPrice) : product.costPrice,
          warrantyMonths: product.warrantyMonths,
        },
      })
      await tx.serialLifecycleEvent.create({
        data: {
          serialId: sn.id,
          companyId: ctx.companyId,
          eventType: 'IMPORT',
          toStatus: 'IN_STOCK',
          warehouseId: wh.id,
          actorId: ctx.userId,
          note: body.note || 'Nhập serial thủ công',
        },
      })
      return sn
    })

    await logAudit({ ctx, action: 'SERIAL_CREATE', entityType: 'SERIAL', entityId: serial.id, after: { serialNumber: serial.serialNumber } })
    return ok(serial, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
