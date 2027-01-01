import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const branches = await prisma.branch.findMany({
    where: { code: { in: ['MP-Q3', 'MP-TD', 'VT-115', 'VT-90'] } },
    include: { warehouses: true },
  })

  for (const br of branches) {
    const isFirst = br.code === 'MP-Q3' || br.code === 'VT-115' || br.isMain
    const newCode = isFirst ? 'VT-115' : 'VT-90'
    const newName = isFirst ? 'Vũ Trang 115' : 'Vũ Trang 90'
    const newWhCode = isFirst ? 'WH-VT-115' : 'WH-VT-90'
    const newWhName = isFirst ? 'Kho Vũ Trang 115' : 'Kho Vũ Trang 90'
    const newCashCode = isFirst ? 'CASH-VT-115' : 'CASH-VT-90'
    const newCashName = isFirst ? 'Quỹ tiền mặt Vũ Trang 115' : 'Quỹ tiền mặt Vũ Trang 90'

    await prisma.branch.update({
      where: { id: br.id },
      data: { code: newCode, name: newName },
    })

    for (const wh of br.warehouses) {
      await prisma.warehouse.update({
        where: { id: wh.id },
        data: { code: newWhCode, name: newWhName },
      })
    }

    await prisma.cashAccount.updateMany({
      where: { branchId: br.id, type: 'CASH' },
      data: { code: newCashCode, name: newCashName },
    })
  }

  const updated = await prisma.branch.findMany({
    where: { code: { in: ['VT-115', 'VT-90'] } },
    select: { code: true, name: true, isMain: true, warehouses: { select: { name: true } } },
    orderBy: { isMain: 'desc' },
  })
  console.log('Updated branches:', JSON.stringify(updated, null, 2))
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
