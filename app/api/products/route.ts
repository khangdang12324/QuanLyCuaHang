import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, paginated, handleApiError, getPaginationParams } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { toBigInt } from '@/lib/money'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('products:view')
    const url = req.nextUrl
    const { page, pageSize, skip } = getPaginationParams(url)
    const q = (url.searchParams.get('q') || '').trim()
    const categoryId = url.searchParams.get('categoryId') || undefined
    const productType = url.searchParams.get('productType') || undefined
    const branchId = resolveBranchScope(ctx, url.searchParams.get('branchId'))
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')

    const where = {
      companyId: ctx.companyId,
      deletedAt: null,
      ...(categoryId ? { categoryId } : {}),
      ...(productType ? { productType } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { sku: { contains: q } },
              { barcode: { contains: q } },
              { model: { contains: q } },
            ],
          }
        : {}),
    }

    const [items, total, categories, brands] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          balances: {
            where: branchId ? { branchId } : undefined,
            select: { warehouseId: true, branchId: true, onHand: true, reserved: true, avgCost: true },
          },
          _count: { select: { serials: { where: { status: 'IN_STOCK' } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.product.count({ where }),
      prisma.productCategory.findMany({ where: { companyId: ctx.companyId }, orderBy: { sortOrder: 'asc' } }),
      prisma.brand.findMany({ where: { companyId: ctx.companyId }, orderBy: { name: 'asc' } }),
    ])

    const sanitized = items.map((p) => {
      const totalStock = p.balances.reduce((s, b) => s + b.onHand, 0)
      const totalReserved = p.balances.reduce((s, b) => s + b.reserved, 0)
      return {
        ...p,
        costPrice: canSeeCost ? Number(p.costPrice) : null,
        totalStock,
        availableStock: totalStock - totalReserved,
        inStockSerialCount: p._count.serials,
        specs: (() => {
          try {
            return JSON.parse(p.specsJson || '{}')
          } catch {
            return {}
          }
        })(),
      }
    })

    return ok({ items: sanitized, categories, brands, meta: { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } })
  } catch (err) {
    return handleApiError(err)
  }
}

const createProductSchema = z.object({
  sku: z.string().min(1).max(60),
  barcode: z.string().max(60).optional(),
  name: z.string().min(1).max(200),
  model: z.string().max(100).optional(),
  categoryId: z.string().optional().nullable(),
  brandId: z.string().optional().nullable(),
  productType: z.string().default('ACCESSORY'),
  description: z.string().optional(),
  costPrice: z.number().min(0).default(0),
  retailPrice: z.number().min(0).default(0),
  wholesalePrice: z.number().min(0).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  unit: z.string().default('Cái'),
  warrantyMonths: z.number().int().min(0).max(120).default(12),
  minStock: z.number().int().min(0).default(2),
  maxStock: z.number().int().min(0).default(100),
  imageUrl: z.string().max(500).optional().nullable(),
  images: z.array(z.string().max(500)).max(12).optional(),
  trackSerial: z.boolean().default(false),
  isService: z.boolean().default(false),
  specs: z.record(z.string(), z.unknown()).optional(),
  initialStock: z.number().int().min(0).default(0),
  warehouseId: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('products:manage')
    const body = createProductSchema.parse(await req.json())

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          companyId: ctx.companyId,
          sku: body.sku.trim().toUpperCase(),
          barcode: body.barcode?.trim() || null,
          name: body.name.trim(),
          model: body.model?.trim() || null,
          categoryId: body.categoryId || null,
          brandId: body.brandId || null,
          productType: body.productType,
          description: body.description || null,
          imageUrl: body.imageUrl || body.images?.[0] || null,
          imagesJson: JSON.stringify(body.images ?? (body.imageUrl ? [body.imageUrl] : [])),
          specsJson: JSON.stringify(body.specs ?? {}),
          costPrice: toBigInt(body.costPrice),
          retailPrice: toBigInt(body.retailPrice),
          wholesalePrice: toBigInt(body.wholesalePrice || body.retailPrice),
          taxRate: body.taxRate,
          unit: body.unit,
          warrantyMonths: body.warrantyMonths,
          minStock: body.minStock,
          maxStock: body.maxStock,
          trackSerial: body.trackSerial,
          isService: body.isService,
        },
      })

      if (!body.isService && body.initialStock > 0) {
        const wh = body.warehouseId
          ? await tx.warehouse.findFirst({ where: { id: body.warehouseId, companyId: ctx.companyId } })
          : await tx.warehouse.findFirst({ where: { companyId: ctx.companyId, isDefault: true } })
        if (wh) {
          await tx.inventoryBalance.create({
            data: {
              companyId: ctx.companyId,
              branchId: wh.branchId,
              warehouseId: wh.id,
              productId: created.id,
              onHand: body.initialStock,
              avgCost: toBigInt(body.costPrice),
            },
          })
          await tx.stockMovement.create({
            data: {
              companyId: ctx.companyId,
              branchId: wh.branchId,
              warehouseId: wh.id,
              productId: created.id,
              movementType: 'ADJUST_IN',
              qtyDelta: body.initialStock,
              unitCost: toBigInt(body.costPrice),
              balanceAfter: body.initialStock,
              note: 'Tồn kho ban đầu khi tạo sản phẩm',
              createdById: ctx.userId,
            },
          })
        }
      }
      return created
    })

    await logAudit({
      ctx,
      action: 'PRODUCT_CREATE',
      entityType: 'PRODUCT',
      entityId: product.id,
      after: { sku: product.sku, name: product.name, retailPrice: Number(product.retailPrice) },
    })

    return ok(product, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
