import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function cloudDatasource() {
  if (process.env.VERCEL !== '1') return undefined
  const value = process.env.DATABASE_URL || ''
  if (!/^postgres(ql)?:\/\//.test(value)) throw new Error('Vercel requires a PostgreSQL DATABASE_URL.')
  const url = new URL(value)
  // Prisma 6's client-side pool is per function instance. Respect explicit tuning.
  if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '2')
  if (!url.searchParams.has('pool_timeout')) url.searchParams.set('pool_timeout', '20')
  return { db: { url: url.toString() } }
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: cloudDatasource(),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

globalForPrisma.prisma = prisma
