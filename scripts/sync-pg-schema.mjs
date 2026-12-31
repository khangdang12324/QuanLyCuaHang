/**
 * Generates prisma/schema.postgresql.prisma from prisma/schema.prisma
 * so PostgreSQL production deployments stay 100% synced with the dev SQLite schema.
 */
import fs from 'fs'
import path from 'path'

const src = path.resolve('prisma/schema.prisma')
const dest = path.resolve('prisma/schema.postgresql.prisma')
const content = fs.readFileSync(src, 'utf8')
const pgContent = content.replace(
  /provider\s*=\s*"sqlite"/,
  'provider = "postgresql"'
)
fs.writeFileSync(dest, pgContent, 'utf8')
console.log('Synced prisma/schema.postgresql.prisma successfully.')
