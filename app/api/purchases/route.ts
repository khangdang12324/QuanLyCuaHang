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
          items: {
            include: {
              product: { select: { id: true, sku: true, name: true, imageUrl: true, imagesJson: true, retailPrice: true } },
            },
          },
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
  discountAmount: z.number().min(0).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  note: z.string().optional(),
  submitNow: z.boolean().default(true),
  items: z
    .array(
      z.object({
        productId: z.string().optional().nullable(),
        sku: z.string().optional(),
        name: z.string().min(1),
        unit: z.string().default('Cái'),
        qty: z.number().int().positive(),
        unitCost: z.number().min(0),
        taxRate: z.number().min(0).max(100).default(0),
        note: z.string().optional(),
        images: z.array(z.string().max(500)).max(12).optional(),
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
      const imgNote = it.images && it.images.length > 0 ? `[IMG:${JSON.stringify(it.images)}]` : ''
      const combinedNote = [it.note?.trim(), imgNote].filter(Boolean).join(' ')
      return {
        productId: it.productId || null,
        sku: it.sku || null,
        name: it.name.trim(),
        unit: it.unit || 'Cái',
        qtyOrdered: it.qty,
        unitCost,
        taxRate: it.taxRate ?? body.taxRate ?? 0,
        lineTotal,
        note: combinedNote || null,
      }
    })

    const discountAmount = toBigInt(body.discountAmount)
    const taxable = subtotal > discountAmount ? subtotal - discountAmount : 0n
    const taxAmount = (taxable * BigInt(body.taxRate)) / 100n
    const totalAmount = taxable + taxAmount

    const po = await prisma.$transaction(async (tx) => {
      const created = await tx.purchaseOrder.create({
        data: {
          companyId: ctx.companyId,
          branchId: wh.branchId,
          warehouseId: wh.id,
          poCode: generateCode('PO'),
          supplierId: body.supplierId || null,
          supplierName: body.supplierName.trim(),
          status: body.submitNow ? 'PENDING_APPROVAL' : 'DRAFT',
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          expectedAt: body.expectedAt ? new Date(body.expectedAt) : null,
          note: body.note || null,
          createdById: ctx.userId,
          items: { create: itemRows },
        },
        include: { items: { include: { product: { select: { id: true, sku: true, name: true, imageUrl: true, imagesJson: true } } } } },
      })

      // Persist uploaded images to linked catalog products so product cards & details show them immediately
      for (const it of body.items) {
        if (it.productId && it.images && it.images.length > 0) {
          const prod = await tx.product.findFirst({ where: { id: it.productId, companyId: ctx.companyId } })
          if (prod) {
            let prev: string[] = []
            try {
              const p = JSON.parse(prod.imagesJson || '[]')
              if (Array.isArray(p)) prev = p
            } catch {
              prev = []
            }
            const merged = [...new Set([...prev, ...it.images])].slice(0, 12)
            await tx.product.update({
              where: { id: prod.id },
              data: {
                imageUrl: merged[0] ?? prod.imageUrl,
                imagesJson: JSON.stringify(merged),
              },
            })
          }
        }
      }
      return created
    })

    await logAudit({ ctx, action: 'PO_CREATE', entityType: 'PURCHASE_ORDER', entityId: po.id, after: { poCode: po.poCode, totalAmount: Number(po.totalAmount) } })
    return ok(po, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
