import { Prisma, PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const PREFIX = 'perf-dir-'

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Từ chối chạy seed performance trên production.')
  }
  const args = process.argv.slice(2)
  if (args.includes('--cleanup')) {
    const res = await prisma.directItem.deleteMany({ where: { id: { startsWith: PREFIX } } })
    console.log(`Đã dọn ${res.count} dòng kiểm thử hiệu năng.`)
    return
  }

  const mode = args.includes('--stress') ? 'stress' : 'medium'
  const count = mode === 'stress' ? 10000 : 1000

  const company = await prisma.company.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } })
  const branches = company ? await prisma.branch.findMany({ where: { companyId: company.id } }) : []
  if (!company || branches.length === 0) throw new Error('Thiếu Company/Branch.')

  await prisma.directItem.deleteMany({ where: { id: { startsWith: PREFIX } } })
  const statuses = ['NEEDED', 'ORDERED', 'RECEIVED', 'INVOICED', 'DONE', 'CANCELLED']
  const start = Date.now()

  const batch: Prisma.DirectItemCreateManyInput[] = []
  for (let i = 1; i <= count; i++) {
    batch.push({
      id: `${PREFIX}${mode}-${String(i).padStart(5, '0')}`,
      companyId: company.id,
      branchId: branches[i % branches.length].id,
      reference: `PERF${String(i).padStart(6, '0')}`,
      customer: `Khách PERF ${i}`,
      phone: '0900000000',
      sku: `PERF-SKU-${i}`,
      name: `[PERF] Linh kiện kiểm thử hiệu năng #${i}`,
      qty: 1 + (i % 5),
      receivedQty: i % 3 === 0 ? 1 : 0,
      supplier: `NPP PERF ${(i % 8) + 1}`,
      assignee: `NV PERF ${(i % 6) + 1}`,
      salePrice: BigInt(500000 + (i % 20) * 150000),
      costPrice: BigInt(350000 + (i % 20) * 100000),
      paidAmount: BigInt(0),
      status: statuses[i % statuses.length],
      note: '[PERF] Dữ liệu đo hiệu năng',
      syncStatus: 'NOT_CONFIGURED',
      historyJson: '[]',
    })
    if (batch.length === 500) {
      await prisma.directItem.createMany({ data: batch.splice(0, batch.length) })
    }
  }
  if (batch.length > 0) await prisma.directItem.createMany({ data: batch })
  console.log(`Đã seed ${count} dòng (${mode}) trong ${Date.now() - start}ms.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
