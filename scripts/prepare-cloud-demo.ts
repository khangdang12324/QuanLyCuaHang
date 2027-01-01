import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { assertCloudDemoEnvironment, DEMO_ID, seedCloudDemo } from './cloud-demo-data'
import {
  assertEmptyCloudDemoDatabase,
  assertSafeInitialMigration,
  shouldBootstrapCloudDemo,
  type CloudDatabaseTable,
} from './cloud-database-safety'

const INITIAL_MIGRATION = '20270101000000_initial'

async function listTables(db: PrismaClient) {
  return db.$queryRaw<CloudDatabaseTable[]>`
    SELECT table_schema, table_name
    FROM information_schema.tables
    WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
      AND table_type = 'BASE TABLE'
    ORDER BY table_schema, table_name
  `
}

async function findNonEmptyPublicTables(db: PrismaClient) {
  const tables = await db.$queryRaw<Array<{ table_name: string }>>`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name <> '_prisma_migrations'
  `
  const nonEmpty: string[] = []
  for (const { table_name } of tables) {
    const identifier = table_name.replace(/"/g, '""')
    const [row] = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
      `SELECT COUNT(*)::bigint AS count FROM "public"."${identifier}"`
    )
    if (row.count > 0n) nonEmpty.push(table_name)
  }
  return nonEmpty
}

async function main() {
  if (!shouldBootstrapCloudDemo(process.env)) return

  const db = new PrismaClient()
  let tables: CloudDatabaseTable[]
  let initialMigrationApplied = false
  try {
    tables = await listTables(db)
    const migrationTableExists = tables.some(
      (table) => table.table_schema === 'public' && table.table_name === '_prisma_migrations'
    )
    if (migrationTableExists) {
      const migration = await db.$queryRaw<Array<{ migration_name: string }>>`
        SELECT migration_name
        FROM public."_prisma_migrations"
        WHERE migration_name = ${INITIAL_MIGRATION} AND finished_at IS NOT NULL
        LIMIT 1
      `
      initialMigrationApplied = migration.length > 0
    }
    assertSafeInitialMigration(tables, initialMigrationApplied)
  } finally {
    await db.$disconnect()
  }

  execFileSync(
    process.execPath,
    [
      'node_modules/prisma/build/index.js',
      'migrate',
      'deploy',
      '--schema=prisma/postgresql/schema.prisma',
    ],
    { stdio: 'inherit' }
  )

  const seededDb = new PrismaClient()
  try {
    const seedMarker = await seededDb.systemSetting.findUnique({
      where: { companyId_key: { companyId: DEMO_ID, key: 'cloud-demo-seed-v1' } },
      select: { valueJson: true },
    })
    if (seedMarker) {
      const marker = JSON.parse(seedMarker.valueJson)
      if (marker?.version === 1 && marker?.synthetic === true) return
      throw new Error('Dấu seed DEMO không hợp lệ; từ chối tiếp tục.')
    }

    assertEmptyCloudDemoDatabase(await findNonEmptyPublicTables(seededDb))

    const seedPassword = randomBytes(32).toString('base64url')
    const databaseUrl = new URL(process.env.DATABASE_URL!)
    assertCloudDemoEnvironment({
      ...process.env,
      DEMO_DATABASE_CONFIRM: `${databaseUrl.hostname}${databaseUrl.pathname}`,
      CONFIRM_DEMO_SEED: DEMO_ID,
      DEMO_SEED_PASSWORD: seedPassword,
    })
    await seedCloudDemo(seededDb, seedPassword)
    console.log('Đã tạo schema PostgreSQL và khởi tạo dữ liệu DEMO giả lập.')
  } finally {
    await seededDb.$disconnect()
  }
}

main().catch((error: unknown) => {
  if (error instanceof Error && error.name.startsWith('Prisma')) {
    console.error(`${error.name}: không thể kiểm tra hoặc khởi tạo PostgreSQL DEMO.`)
  } else {
    console.error(error instanceof Error ? error.message : 'Không thể khởi tạo PostgreSQL DEMO.')
  }
  process.exitCode = 1
})
