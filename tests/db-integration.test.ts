import { describe, it, expect, afterAll } from 'vitest'
import { prisma } from '@/lib/db'
import { applyStockMovement } from '@/lib/inventory-service'

describe('Database Integrity & Multi-Tenant Isolation', () => {
  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('has 3 independent seeded companies with scoped customers', async () => {
    const companies = await prisma.company.findMany()
    expect(companies.length).toBe(3)

    const c0 = companies.find((c) => c.companyCode === 'CMP-MINHPHAT')!
    const c1 = companies.find((c) => c.companyCode === 'CMP-HOANGGIA')!

    const c0Custs = await prisma.customer.count({ where: { companyId: c0.id } })
    const c1Custs = await prisma.customer.count({ where: { companyId: c1.id } })
    expect(c0Custs).toBe(100)
    expect(c1Custs).toBe(5)

    // Cross-tenant query must return 0 records
    const cross = await prisma.customer.findFirst({
      where: { companyId: c0.id, code: 'HGKH001' },
    })
    expect(cross).toBeNull()
  })

  it('seeded dataset meets target volume across core modules', async () => {
    const [users, products, serials, sales, purchases, repairs, warranties, b2b] = await Promise.all([
      prisma.user.count(),
      prisma.product.count(),
      prisma.productSerial.count(),
      prisma.salesOrder.count(),
      prisma.purchaseOrder.count(),
      prisma.repairTicket.count(),
      prisma.warrantyTicket.count(),
      prisma.businessTransaction.count(),
    ])
    expect(users).toBeGreaterThanOrEqual(20)
    expect(products).toBeGreaterThanOrEqual(100)
    expect(serials).toBeGreaterThanOrEqual(200)
    expect(sales).toBe(300)
    expect(purchases).toBe(100)
    expect(repairs).toBe(50)
    expect(warranties).toBe(30)
    expect(b2b).toBe(30)
  })

  it('blocks negative stock inside atomic stock ledger transaction', async () => {
    const bal = await prisma.inventoryBalance.findFirst({
      where: { onHand: { lt: 50 } },
    })
    expect(bal).not.toBeNull()
    await expect(
      prisma.$transaction((tx) =>
        applyStockMovement(tx, {
          companyId: bal!.companyId,
          branchId: bal!.branchId,
          warehouseId: bal!.warehouseId,
          productId: bal!.productId,
          movementType: 'SALE_OUT',
          qtyDelta: -(bal!.onHand + 999),
          allowNegative: false,
        })
      )
    ).rejects.toThrow(/Không đủ tồn kho/)
  })
})
