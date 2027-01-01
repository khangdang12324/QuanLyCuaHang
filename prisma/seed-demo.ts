import { PrismaClient } from '@prisma/client'
import { seedDirectData } from './seed-direct'

const prisma = new PrismaClient()

function assertSafeEnv() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Từ chối chạy seed DEMO trên môi trường production (NODE_ENV=production).')
  }
}

const USED_WAREHOUSE_PRODUCTS = [
  { name: '[KHO CŨ] RAM tháo máy DDR4 8GB Bus 2666', cost: 220000, retail: 360000, warranty: 3, qty: 14 },
  { name: '[KHO CŨ] RAM laptop DDR4 16GB tháo máy', cost: 520000, retail: 760000, warranty: 3, qty: 8 },
  { name: '[KHO CŨ] SSD đã qua sử dụng Samsung 256GB NVMe', cost: 340000, retail: 520000, warranty: 3, qty: 12 },
  { name: '[KHO CŨ] SSD đã qua sử dụng Kingston 480GB SATA', cost: 420000, retail: 650000, warranty: 3, qty: 9 },
  { name: '[KHO CŨ] HDD cũ WD Blue 500GB 7200rpm', cost: 160000, retail: 280000, warranty: 1, qty: 16 },
  { name: '[KHO CŨ] HDD cũ Seagate 1TB sức khỏe 98%', cost: 310000, retail: 490000, warranty: 3, qty: 11 },
  { name: '[KHO CŨ] Mainboard cũ ASUS H310M-K R2.0', cost: 680000, retail: 1050000, warranty: 3, qty: 5 },
  { name: '[KHO CŨ] Mainboard cũ Gigabyte B450M DS3H', cost: 890000, retail: 1320000, warranty: 3, qty: 4 },
  { name: '[KHO CŨ] Laptop cũ Dell Latitude 5400 i5-8265U/8/256', cost: 4600000, retail: 6290000, warranty: 6, qty: 3 },
  { name: '[KHO CŨ] Laptop cũ ThinkPad T480 i5-8350U/16/512', cost: 5400000, retail: 7190000, warranty: 6, qty: 2 },
  { name: '[KHO CŨ] Màn hình tháo máy Dell 14 inch FHD IPS', cost: 520000, retail: 890000, warranty: 3, qty: 6 },
  { name: '[KHO CŨ] Màn hình tháo máy HP 15.6 inch HD 30P', cost: 450000, retail: 760000, warranty: 3, qty: 7 },
  { name: '[KHO CŨ] Adapter cũ Dell 65W zin bóc máy', cost: 140000, retail: 250000, warranty: 3, qty: 15 },
  { name: '[KHO CŨ] Adapter cũ Lenovo 90W chân vuông', cost: 160000, retail: 280000, warranty: 3, qty: 10 },
  { name: '[KHO CŨ] VGA đã qua sử dụng GTX 1660 Super 6GB', cost: 2400000, retail: 3290000, warranty: 3, qty: 4 },
  { name: '[KHO CŨ] VGA đã qua sử dụng RX 580 8GB', cost: 1150000, retail: 1690000, warranty: 1, qty: 6 },
]

const EXTRA_CATEGORIES = [
  'Mực in & Drum', 'Thiết bị văn phòng', 'Cáp tín hiệu', 'Thiết bị camera',
  'Linh kiện laptop', 'Pin laptop', 'Màn hình laptop', 'Bàn phím laptop',
  'Adapter & Sạc', 'Kho hàng cũ', 'Phụ kiện sửa chữa', 'Tản nhiệt',
]

async function main() {
  assertSafeEnv()
  const company = await prisma.company.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } })
  if (!company) throw new Error('Chưa có Company. Hãy chạy npm run db:seed trước.')
  const branches = await prisma.branch.findMany({ where: { companyId: company.id, isActive: true }, orderBy: { createdAt: 'asc' } })
  const mainBranch = branches[0]
  if (!mainBranch) throw new Error('Chưa có Branch.')

  // 1. Ensure specialized warehouses exist (Kho hàng cũ, Kho linh kiện sửa chữa, Kho bảo hành)
  const whSpecs = [
    { code: 'DEMO-WH-OLD', name: 'Kho hàng cũ (DEMO)', type: 'RETURNED' },
    { code: 'DEMO-WH-REP', name: 'Kho linh kiện sửa chữa (DEMO)', type: 'REPAIR' },
    { code: 'DEMO-WH-WAR', name: 'Kho bảo hành (DEMO)', type: 'WARRANTY' },
  ]
  const createdWh: Record<string, string> = {}
  for (const ws of whSpecs) {
    const wh = await prisma.warehouse.upsert({
      where: { companyId_code: { companyId: company.id, code: ws.code } },
      update: { name: ws.name },
      create: {
        companyId: company.id,
        branchId: mainBranch.id,
        code: ws.code,
        name: ws.name,
        isActive: true,
      },
    })
    createdWh[ws.code] = wh.id
  }

  // 2. Ensure extra categories exist (total ~30 categories)
  for (let i = 0; i < EXTRA_CATEGORIES.length; i++) {
    const name = EXTRA_CATEGORIES[i]
    const code = `DEMO-CAT-${String(i + 1).padStart(2, '0')}`
    await prisma.productCategory.upsert({
      where: { companyId_code: { companyId: company.id, code } },
      update: { name },
      create: { companyId: company.id, code, name, sortOrder: 100 + i },
    })
  }
  const oldCat = await prisma.productCategory.findFirst({ where: { companyId: company.id, code: 'DEMO-CAT-10' } })

  // 3. Ensure 80 used-warehouse products (16 base types × 5 graded units / lots) in Kho hàng cũ
  let usedCount = 0
  for (let i = 0; i < USED_WAREHOUSE_PRODUCTS.length; i++) {
    const base = USED_WAREHOUSE_PRODUCTS[i]
    for (let lot = 1; lot <= 5; lot++) {
      const sku = `DEMO-OLD-${String(i + 1).padStart(2, '0')}-${lot}`
      const grade = lot <= 2 ? '99%' : lot <= 4 ? '95%' : '90%'
      const prod = await prisma.product.upsert({
        where: { companyId_sku: { companyId: company.id, sku } },
        update: {},
        create: {
          companyId: company.id,
          categoryId: oldCat?.id ?? null,
          sku,
          name: `${base.name} (${grade})`,
          unit: 'Cái',
          costPrice: BigInt(base.cost),
          retailPrice: BigInt(base.retail),
          wholesalePrice: BigInt(Math.round(base.retail * 0.92)),
          warrantyMonths: base.warranty,
          description: `[DEMO] Hàng kho cũ phân loại ngoại hình ${grade}, đã test cơ bản.`,
          isActive: true,
          trackSerial: base.name.includes('Laptop') || base.name.includes('VGA'),
        },
      })
      const qty = Math.max(1, base.qty - lot * 2)
      await prisma.inventoryBalance.upsert({
        where: { warehouseId_productId: { warehouseId: createdWh['DEMO-WH-OLD'], productId: prod.id } },
        update: {},
        create: {
          companyId: company.id,
          branchId: mainBranch.id,
          warehouseId: createdWh['DEMO-WH-OLD'],
          productId: prod.id,
          onHand: qty,
          avgCost: BigInt(base.cost),
        },
      })
      usedCount++
    }
  }

  // 4. Seed 502 DIRECT items (exact screenshot counts + 8 simulated sync errors + multi-item orders)
  await seedDirectData()

  // 5. Summary of actual DB rows after seed
  const summary = {
    company: company.name,
    branches: branches.map((b) => b.name),
    warehouses: await prisma.warehouse.count({ where: { companyId: company.id } }),
    categories: await prisma.productCategory.count({ where: { companyId: company.id } }),
    products: await prisma.product.count({ where: { companyId: company.id } }),
    usedProductsAdded: usedCount,
    suppliers: await prisma.supplier.count({ where: { companyId: company.id } }),
    customers: await prisma.customer.count({ where: { companyId: company.id } }),
    directItems: await prisma.directItem.count({ where: { companyId: company.id } }),
    purchaseOrders: await prisma.purchaseOrder.count({ where: { companyId: company.id } }),
    salesOrders: await prisma.salesOrder.count({ where: { companyId: company.id } }),
    repairTickets: await prisma.repairTicket.count({ where: { companyId: company.id } }),
    warrantyTickets: await prisma.warrantyTicket.count({ where: { companyId: company.id } }),
    cashTransactions: await prisma.cashTransaction.count({ where: { companyId: company.id } }),
    stockTransfers: await prisma.stockTransfer.count({ where: { companyId: company.id } }),
  }
  console.log('Seed DEMO toàn hệ thống hoàn tất:', JSON.stringify(summary, null, 2))
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
