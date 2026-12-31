import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { applyStockMovement } from '@/lib/inventory-service'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('inventory:view')
    const url = req.nextUrl
    const branchId = resolveBranchScope(ctx, url.searchParams.get('branchId'))
    const warehouseId = url.searchParams.get('warehouseId') || undefined
    const q = (url.searchParams.get('q') || '').trim()
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')

    const [balances, movements, transfers, warehouses] = await Promise.all([
      prisma.inventoryBalance.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          ...(warehouseId ? { warehouseId } : {}),
          ...(q
            ? {
                product: {
                  OR: [{ name: { contains: q } }, { sku: { contains: q } }],
                },
              }
            : {}),
        },
        include: {
          product: { select: { id: true, sku: true, name: true, unit: true, minStock: true, maxStock: true, retailPrice: true, trackSerial: true } },
          warehouse: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, name: true } },
        },
        orderBy: [{ onHand: 'asc' }],
        take: 200,
      }),
      prisma.stockMovement.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          ...(warehouseId ? { warehouseId } : {}),
        },
        include: {
          product: { select: { sku: true, name: true } },
          warehouse: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.stockTransfer.findMany({
        where: { companyId: ctx.companyId },
        include: {
          fromWarehouse: { select: { name: true } },
          toWarehouse: { select: { name: true } },
          items: { include: { product: { select: { sku: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.warehouse.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { name: 'asc' },
      }),
    ])

    return ok({
      balances: balances.map((b) => ({
        ...b,
        avgCost: canSeeCost ? Number(b.avgCost) : null,
        available: b.onHand - b.reserved,
        lowStock: b.product.minStock > 0 && b.onHand <= b.product.minStock,
      })),
      movements: movements.map((m) => ({
        ...m,
        unitCost: canSeeCost ? Number(m.unitCost) : null,
      })),
      transfers,
      warehouses,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('ADJUST'),
    warehouseId: z.string().min(1),
    productId: z.string().min(1),
    qtyDelta: z.number().int().refine((v) => v !== 0, 'Số lượng điều chỉnh phải khác 0'),
    unitCost: z.number().min(0).optional(),
    note: z.string().min(2, 'Vui lòng ghi lý do điều chỉnh'),
  }),
  z.object({
    action: z.literal('TRANSFER'),
    fromWarehouseId: z.string().min(1),
    toWarehouseId: z.string().min(1),
    productId: z.string().min(1),
    qty: z.number().int().positive(),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal('STOCKTAKE'),
    warehouseId: z.string().min(1),
    items: z.array(z.object({ productId: z.string().min(1), countedQty: z.number().int().min(0) })).min(1),
    note: z.string().optional(),
  }),
])

export async function POST(req: NextRequest) {
  try {
    const body = actionSchema.parse(await req.json())
    const ctx = await requireAuth(
      body.action === 'ADJUST' || body.action === 'STOCKTAKE'
        ? 'inventory:adjust'
        : 'inventory:manage'
    )

    if (body.action === 'ADJUST') {
      const wh = await prisma.warehouse.findFirst({ where: { id: body.warehouseId, companyId: ctx.companyId } })
      const prod = await prisma.product.findFirst({ where: { id: body.productId, companyId: ctx.companyId } })
      if (!wh || !prod) return fail('Kho hoặc sản phẩm không hợp lệ.', 404)

      const result = await prisma.$transaction((tx) =>
        applyStockMovement(tx, {
          companyId: ctx.companyId,
          branchId: wh.branchId,
          warehouseId: wh.id,
          productId: prod.id,
          movementType: body.qtyDelta > 0 ? 'ADJUST_IN' : 'ADJUST_OUT',
          qtyDelta: body.qtyDelta,
          unitCost: body.unitCost !== undefined ? body.unitCost : Number(prod.costPrice),
          referenceType: 'ADJUSTMENT',
          referenceCode: generateCode('DC'),
          note: body.note,
          createdById: ctx.userId,
        })
      )
      await logAudit({ ctx, action: 'INVENTORY_ADJUST', entityType: 'INVENTORY', entityId: prod.id, after: { warehouseId: wh.id, qtyDelta: body.qtyDelta, reason: body.note } })
      return ok(result, 201)
    }

    if (body.action === 'TRANSFER') {
      if (body.fromWarehouseId === body.toWarehouseId) {
        return fail('Kho nhận phải khác kho xuất.', 400)
      }
      const [fromWh, toWh, prod] = await Promise.all([
        prisma.warehouse.findFirst({ where: { id: body.fromWarehouseId, companyId: ctx.companyId } }),
        prisma.warehouse.findFirst({ where: { id: body.toWarehouseId, companyId: ctx.companyId } }),
        prisma.product.findFirst({ where: { id: body.productId, companyId: ctx.companyId } }),
      ])
      if (!fromWh || !toWh || !prod) return fail('Kho hoặc sản phẩm không thuộc công ty.', 404)

      const code = generateCode('CK')
      const transfer = await prisma.$transaction(async (tx) => {
        const tr = await tx.stockTransfer.create({
          data: {
            companyId: ctx.companyId,
            transferCode: code,
            fromWarehouseId: fromWh.id,
            toWarehouseId: toWh.id,
            status: 'RECEIVED',
            note: body.note || null,
            createdById: ctx.userId,
            shippedAt: new Date(),
            receivedAt: new Date(),
            items: { create: [{ productId: prod.id, qty: body.qty, note: body.note || null }] },
          },
        })
        const out = await applyStockMovement(tx, {
          companyId: ctx.companyId,
          branchId: fromWh.branchId,
          warehouseId: fromWh.id,
          productId: prod.id,
          movementType: 'TRANSFER_OUT',
          qtyDelta: -body.qty,
          referenceType: 'STOCK_TRANSFER',
          referenceId: tr.id,
          referenceCode: code,
          note: `Chuyển sang ${toWh.name}`,
          createdById: ctx.userId,
        })
        await applyStockMovement(tx, {
          companyId: ctx.companyId,
          branchId: toWh.branchId,
          warehouseId: toWh.id,
          productId: prod.id,
          movementType: 'TRANSFER_IN',
          qtyDelta: body.qty,
          unitCost: out.unitCostUsed,
          referenceType: 'STOCK_TRANSFER',
          referenceId: tr.id,
          referenceCode: code,
          note: `Nhận từ ${fromWh.name}`,
          createdById: ctx.userId,
        })
        return tr
      })

      await logAudit({ ctx, action: 'INVENTORY_TRANSFER', entityType: 'STOCK_TRANSFER', entityId: transfer.id, after: { code, qty: body.qty } })
      return ok(transfer, 201)
    }

    // STOCKTAKE
    const wh = await prisma.warehouse.findFirst({ where: { id: body.warehouseId, companyId: ctx.companyId } })
    if (!wh) return fail('Kho không hợp lệ.', 404)
    const code = generateCode('KK')
    const stocktake = await prisma.$transaction(async (tx) => {
      const created = await tx.stocktake.create({
        data: {
          companyId: ctx.companyId,
          stocktakeCode: code,
          warehouseId: wh.id,
          status: 'APPROVED',
          note: body.note || null,
          createdById: ctx.userId,
          approvedById: ctx.userId,
          approvedAt: new Date(),
        },
      })
      for (const line of body.items) {
        const bal = await tx.inventoryBalance.findUnique({
          where: { warehouseId_productId: { warehouseId: wh.id, productId: line.productId } },
        })
        const systemQty = bal?.onHand ?? 0
        const diffQty = line.countedQty - systemQty
        await tx.stocktakeItem.create({
          data: { stocktakeId: created.id, productId: line.productId, systemQty, countedQty: line.countedQty, diffQty },
        })
        if (diffQty !== 0) {
          await applyStockMovement(tx, {
            companyId: ctx.companyId,
            branchId: wh.branchId,
            warehouseId: wh.id,
            productId: line.productId,
            movementType: 'STOCKTAKE_ADJUST',
            qtyDelta: diffQty,
            referenceType: 'STOCKTAKE',
            referenceId: created.id,
            referenceCode: code,
            note: `Kiểm kê: hệ thống ${systemQty} → thực tế ${line.countedQty}`,
            createdById: ctx.userId,
          })
        }
      }
      return created
    })
    await logAudit({ ctx, action: 'INVENTORY_STOCKTAKE', entityType: 'STOCKTAKE', entityId: stocktake.id, after: { code, itemCount: body.items.length } })
    return ok(stocktake, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
