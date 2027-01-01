import type { Prisma } from '@prisma/client'
import { toBigInt } from './money'

/**
 * Atomic Stock Ledger service.
 * Always runs inside a Prisma transaction (`tx`).
 * Uses weighted average cost for standard inventory, and forbids negative stock
 * unless explicitly permitted by caller.
 */
export async function applyStockMovement(
  tx: Prisma.TransactionClient,
  input: {
    companyId: string
    branchId: string
    warehouseId: string
    productId: string
    movementType: string
    qtyDelta: number // positive = in, negative = out
    unitCost?: bigint | number
    referenceType?: string
    referenceId?: string
    referenceCode?: string
    note?: string
    createdById?: string | null
    allowNegative?: boolean
  }
) {
  if (!Number.isInteger(input.qtyDelta) || input.qtyDelta === 0) {
    throw new Error('BUSINESS: Số lượng biến động kho phải là số nguyên khác 0.')
  }

  const existing = await tx.inventoryBalance.findUnique({
    where: {
      warehouseId_productId: {
        warehouseId: input.warehouseId,
        productId: input.productId,
      },
    },
  })

  const prevOnHand = existing?.onHand ?? 0
  const prevAvgCost = existing?.avgCost ?? 0n
  const nextOnHand = prevOnHand + input.qtyDelta

  if (nextOnHand < 0 && !input.allowNegative) {
    throw new Error(
      `BUSINESS: Không đủ tồn kho (tồn hiện tại: ${prevOnHand}, yêu cầu xuất: ${Math.abs(input.qtyDelta)}).`
    )
  }

  // Weighted average cost update on stock-in
  let nextAvgCost = prevAvgCost
  const costBig = input.unitCost !== undefined ? toBigInt(input.unitCost) : prevAvgCost
  if (input.qtyDelta > 0 && costBig >= 0n) {
    const totalPrevValue = BigInt(Math.max(0, prevOnHand)) * prevAvgCost
    const totalInValue = BigInt(input.qtyDelta) * costBig
    const denom = BigInt(Math.max(1, Math.max(0, prevOnHand) + input.qtyDelta))
    nextAvgCost = (totalPrevValue + totalInValue) / denom
  }

  const balance = await tx.inventoryBalance.upsert({
    where: {
      warehouseId_productId: {
        warehouseId: input.warehouseId,
        productId: input.productId,
      },
    },
    create: {
      companyId: input.companyId,
      branchId: input.branchId,
      warehouseId: input.warehouseId,
      productId: input.productId,
      onHand: nextOnHand,
      avgCost: costBig >= 0n ? costBig : 0n,
    },
    update: {
      onHand: nextOnHand,
      avgCost: nextAvgCost,
    },
  })

  const movement = await tx.stockMovement.create({
    data: {
      companyId: input.companyId,
      branchId: input.branchId,
      warehouseId: input.warehouseId,
      productId: input.productId,
      movementType: input.movementType,
      qtyDelta: input.qtyDelta,
      unitCost: input.qtyDelta > 0 ? costBig : prevAvgCost,
      balanceAfter: nextOnHand,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      referenceCode: input.referenceCode ?? null,
      note: input.note ?? null,
      createdById: input.createdById ?? null,
    },
  })

  return { balance, movement, unitCostUsed: input.qtyDelta > 0 ? costBig : prevAvgCost }
}
