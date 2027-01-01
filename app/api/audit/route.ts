import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { paginated, handleApiError, getPaginationParams } from '@/lib/api'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('admin:audit')
    const url = req.nextUrl
    const { page, pageSize, skip } = getPaginationParams(url)
    const action = url.searchParams.get('action') || undefined
    const entityType = url.searchParams.get('entityType') || undefined

    const where = {
      companyId: ctx.companyId,
      ...(action ? { action: { contains: action } } : {}),
      ...(entityType ? { entityType } : {}),
    }

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
    ])

    return paginated(items, total, page, pageSize)
  } catch (err) {
    return handleApiError(err)
  }
}
