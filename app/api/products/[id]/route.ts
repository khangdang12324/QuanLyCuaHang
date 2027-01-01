import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { toBigInt } from '@/lib/money'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth('products:view')
    const { id } = await params
    const product = await prisma.product.findFirst({
      where: { id, companyId: ctx.companyId, deletedAt: null },
      include: {
        category: true,
        brand: true,
        supplier: { select: { id: true, name: true, phone: true } },
        balances: { include: { warehouse: { select: { id: true, name: true } }, branch: { select: { id: true, name: true } } } },
        serials: { take: 50, orderBy: { createdAt: 'desc' } },
      },
    })
    if (!product) return fail('Không tìm thấy sản phẩm.', 404)
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')
    const images: string[] = (() => {
      try {
        const parsed = JSON.parse(product.imagesJson || '[]')
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    })()
    if (images.length === 0 && product.imageUrl) images.push(product.imageUrl)
    return ok({ ...product, images, costPrice: canSeeCost ? Number(product.costPrice) : null })
  } catch (err) {
    return handleApiError(err)
  }
}

const patchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  barcode: z.string().max(60).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  brandId: z.string().optional().nullable(),
  costPrice: z.number().min(0).optional(),
  retailPrice: z.number().min(0).optional(),
  wholesalePrice: z.number().min(0).optional(),
  warrantyMonths: z.number().int().min(0).max(120).optional(),
  minStock: z.number().int().min(0).optional(),
  maxStock: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().max(500).optional().nullable(),
  images: z.array(z.string().max(500)).max(12).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth('products:manage')
    const { id } = await params
    const body = patchSchema.parse(await req.json())

    const existing = await prisma.product.findFirst({ where: { id, companyId: ctx.companyId, deletedAt: null } })
    if (!existing) return fail('Không tìm thấy sản phẩm.', 404)

    const updated = await prisma.product.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.barcode !== undefined ? { barcode: body.barcode } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
        ...(body.brandId !== undefined ? { brandId: body.brandId } : {}),
        ...(body.costPrice !== undefined ? { costPrice: toBigInt(body.costPrice) } : {}),
        ...(body.retailPrice !== undefined ? { retailPrice: toBigInt(body.retailPrice) } : {}),
        ...(body.wholesalePrice !== undefined ? { wholesalePrice: toBigInt(body.wholesalePrice) } : {}),
        ...(body.warrantyMonths !== undefined ? { warrantyMonths: body.warrantyMonths } : {}),
        ...(body.minStock !== undefined ? { minStock: body.minStock } : {}),
        ...(body.maxStock !== undefined ? { maxStock: body.maxStock } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.images !== undefined
          ? {
              imagesJson: JSON.stringify(body.images),
              imageUrl: body.images[0] ?? null,
            }
          : body.imageUrl !== undefined
            ? { imageUrl: body.imageUrl }
            : {}),
      },
    })

    const priceChanged = body.retailPrice !== undefined || body.costPrice !== undefined
    await logAudit({
      ctx,
      action: priceChanged ? 'PRODUCT_PRICE_CHANGE' : 'PRODUCT_UPDATE',
      entityType: 'PRODUCT',
      entityId: updated.id,
      before: { retailPrice: Number(existing.retailPrice), costPrice: Number(existing.costPrice) },
      after: { retailPrice: Number(updated.retailPrice), costPrice: Number(updated.costPrice) },
    })

    return ok(updated)
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth('products:manage')
    const { id } = await params
    const existing = await prisma.product.findFirst({ where: { id, companyId: ctx.companyId, deletedAt: null } })
    if (!existing) return fail('Không tìm thấy sản phẩm.', 404)

    await prisma.product.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), isActive: false },
    })

    await logAudit({ ctx, action: 'PRODUCT_DELETE', entityType: 'PRODUCT', entityId: existing.id, before: { sku: existing.sku, name: existing.name } })
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
