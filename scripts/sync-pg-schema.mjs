/**
 * Generates PostgreSQL schemas from prisma/schema.prisma
 * so PostgreSQL production deployments stay 100% synced with the dev SQLite schema.
 */
import fs from 'fs'
import path from 'path'

const src = path.resolve('prisma/schema.prisma')
const dest = path.resolve('prisma/schema.postgresql.prisma')
const migrationSchema = path.resolve('prisma/postgresql/schema.prisma')
const content = fs.readFileSync(src, 'utf8')
if ((content.match(/provider\s*=\s*"sqlite"/g) || []).length !== 1) {
  throw new Error('Expected exactly one SQLite datasource in the main schema.')
}
const pgContent = content.replace(
  /provider\s*=\s*"sqlite"/,
  'provider = "postgresql"'
)
fs.writeFileSync(dest, pgContent, 'utf8')
fs.writeFileSync(migrationSchema, pgContent, 'utf8')
console.log('Synced PostgreSQL Prisma schemas successfully.')
