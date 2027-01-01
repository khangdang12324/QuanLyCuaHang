import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function assertSafeEnv() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Từ chối chạy cleanup DEMO trên môi trường production (NODE_ENV=production).')
  }
}

async function main() {
  assertSafeEnv()
  const delDirect = await prisma.directItem.deleteMany({
    where: { OR: [{ id: { startsWith: 'demo-dir-' } }, { id: { startsWith: 'perf-dir-' } }] },
  })
  const demoProducts = await prisma.product.findMany({
    where: { sku: { startsWith: 'DEMO-OLD-' } },
    select: { id: true },
  })
  const prodIds = demoProducts.map((p) => p.id)
  const delBal = prodIds.length > 0
    ? await prisma.inventoryBalance.deleteMany({ where: { productId: { in: prodIds } } })
    : { count: 0 }
  const delProd = prodIds.length > 0
    ? await prisma.product.deleteMany({ where: { id: { in: prodIds } } })
    : { count: 0 }
  const delCat = await prisma.productCategory.deleteMany({ where: { code: { startsWith: 'DEMO-CAT-' } } })
  const delWh = await prisma.warehouse.deleteMany({ where: { code: { startsWith: 'DEMO-WH-' } } })

  console.log('Cleanup DEMO hoàn tất (không chạm dữ liệu thật):', {
    directItemsRemoved: delDirect.count,
    inventoryBalancesRemoved: delBal.count,
    usedProductsRemoved: delProd.count,
    categoriesRemoved: delCat.count,
    warehousesRemoved: delWh.count,
  })
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
