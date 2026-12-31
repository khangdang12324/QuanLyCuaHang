import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { ok, fail, handleApiError, getPaginationParams } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('purchase:view')
    const url = req.nextUrl
    const { page, pageSize, skip } = getPaginationParams(url)
    const status = url.searchParams.get('status') || undefined
    const q = (url.searchParams.get('q') || '').trim()
    const branchId = resolveBranchScope(ctx, url.searchParams.get('branchId'))

    const where = {
      companyId: ctx.companyId,
      ...(branchId ? { branchId } : {}),
      ...(status ? { status } : {}),
      ...(q
        ? { OR: [{ poCode: { contains: q } }, { supplierName: { contains: q } }] }
        : {}),
    }

    const [items, total, suppliers] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        include: {
          branch: { select: { name: true } },
          warehouse: { select: { name: true } },
          supplier: { select: { id: true, name: true } },
          items: true,
        },
        orderBy: { orderedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.purchaseOrder.count({ where }),
      prisma.supplier.findMany({ where: { companyId: ctx.companyId, deletedAt: null }, orderBy: { name: 'asc' } }),
    ])

    return ok({ items, suppliers, meta: { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } })
  } catch (err) {
    return handleApiError(err)
  }
}

const createPOSchema = z.object({
  supplierId: z.string().optional().nullable(),
  supplierName: z.string().min(1),
  warehouseId: z.string().min(1),
  expectedAt: z.string().optional().nullable(),
  note: z.string().optional(),
  submitNow: z.boolean().default(true),
  items: z
    .array(
      z.object({
        productId: z.string().optional().nullable(),
        sku: z.string().optional(),
        name: z.string().min(1),
        qty: z.number().int().positive(),
        unitCost: z.number().min(0),
      })
    )
    .min(1),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('purchase:create')
    const body = createPOSchema.parse(await req.json())

    const wh = await prisma.warehouse.findFirst({ where: { id: body.warehouseId, companyId: ctx.companyId } })
    if (!wh) return fail('Kho nhận hàng không hợp lệ.', 404)

    let subtotal = 0n
    const itemRows = body.items.map((it) => {
      const unitCost = toBigInt(it.unitCost)
      const lineTotal = unitCost * BigInt(it.qty)
      subtotal += lineTotal
      return {
        productId: it.productId || null,
        sku: it.sku || null,
        name: it.name.trim(),
        qtyOrdered: it.qty,
        unitCost,
        lineTotal,
      }
    })

    const po = await prisma.purchaseOrder.create({
      data: {
        companyId: ctx.companyId,
        branchId: wh.branchId,
        warehouseId: wh.id,
        poCode: generateCode('PO'),
        supplierId: body.supplierId || null,
        supplierName: body.supplierName.trim(),
        status: body.submitNow ? 'PENDING_APPROVAL' : 'DRAFT',
        subtotal,
        totalAmount: subtotal,
        expectedAt: body.expectedAt ? new Date(body.expectedAt) : null,
        note: body.note || null,
        createdById: ctx.userId,
        items: { create: itemRows },
      },
      include: { items: true },
    })

    await logAudit({ ctx, action: 'PO_CREATE', entityType: 'PURCHASE_ORDER', entityId: po.id, after: { poCode: po.poCode, totalAmount: Number(po.totalAmount) } })
    return ok(po, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
