import { Prisma, PrismaClient } from '@prisma/client'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, copyFileSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

async function main() {
  const raw = process.env.DATABASE_URL || ''
  if (!/^postgres(ql)?:\/\//.test(raw)) throw new Error('Cần DATABASE_URL PostgreSQL.')
  const url = new URL(raw)
  const schema = url.searchParams.get('schema') || 'public'
  const db = new PrismaClient()
  try {
    const tables = await db.$queryRaw<Array<{ table_name: string }>>`SELECT table_name FROM information_schema.tables WHERE table_schema = ${schema} AND table_type = 'BASE TABLE' ORDER BY table_name`
    console.log(JSON.stringify({ schema, tables: tables.map(t => t.table_name) }))
    if (process.argv.includes('--initialize-empty')) {
      if (process.env.CONFIRM_DATABASE_INIT !== `${url.hostname}${url.pathname}`) throw new Error('Cần CONFIRM_DATABASE_INIT khớp hostname/database đích.')
      // Refuse initialization if ANY user tables/views already exist, including other schemas.
      const objects = await db.$queryRaw<Array<{ count: bigint }>>`SELECT count(*)::bigint AS count FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema')`
      if (Number(objects[0].count) !== 0) throw new Error('Database không trống. Không áp dụng schema: cần sao lưu và đánh giá diff trước.')
      const folder = mkdtempSync(path.join(tmpdir(), 'qlch-pg-migrate-'))
      copyFileSync('prisma/schema.postgresql.prisma', path.join(folder, 'schema.prisma'))
      cpSync('prisma/postgresql/migrations', path.join(folder, 'migrations'), { recursive: true })
      execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema', path.join(folder, 'schema.prisma')], { stdio: 'pipe', env: process.env })
      console.log('Đã khởi tạo database trống bằng migration PostgreSQL. Không chạy seed.')
    }
    const present = await db.$queryRaw<Array<{ table_name: string }>>`SELECT table_name FROM information_schema.tables WHERE table_schema = ${schema} AND table_type = 'BASE TABLE'`
    const names = new Set(present.map(t => t.table_name))
    const missing = Prisma.dmmf.datamodel.models.filter(m => !names.has(m.dbName || m.name)).map(m => m.name)
    console.log(JSON.stringify({ expectedModels: Prisma.dmmf.datamodel.models.length, tables: names.size, missing }))
    if (missing.length) process.exitCode = 2
  } finally { await db.$disconnect() }
}
main().catch(error => { console.error(error.name?.startsWith('Prisma') ? `${error.name}: không thể kiểm tra database.` : error.message?.split('\n')[0]); process.exitCode = 1 })
