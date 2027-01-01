import { PrismaClient } from '@prisma/client'
import { assertCloudDemoEnvironment, seedCloudDemo } from './cloud-demo-data'

async function main() {
  assertCloudDemoEnvironment(process.env)
  const db = new PrismaClient()
  try {
    console.log(JSON.stringify(await seedCloudDemo(db, process.env.DEMO_SEED_PASSWORD!)))
  } finally { await db.$disconnect() }
}
main().catch(error => {
  // Prisma errors can contain connection details. Print only our guard messages or error class.
  console.error(error.name?.startsWith('Prisma') ? `${error.name}: kiểm tra database bằng công cụ quản trị.` : error.message)
  process.exitCode = 1
})
