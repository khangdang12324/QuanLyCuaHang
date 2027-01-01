import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, handleApiError } from '@/lib/api'

export async function GET() {
  try {
    const ctx = await requireAuth()
    const roster = await prisma.systemSetting.findUnique({ where: { companyId_key: { companyId: ctx.companyId, key: 'staff-roster' } } })
    return ok({ items: roster ? JSON.parse(roster.valueJson) : [] })
  } catch (error) { return handleApiError(error) }
}
