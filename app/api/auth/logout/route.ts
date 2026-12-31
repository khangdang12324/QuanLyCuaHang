import { NextRequest } from 'next/server'
import { getAuthContext, clearSessionCookie } from '@/lib/auth'
import { ok, handleApiError, getClientIp } from '@/lib/api'
import { logAudit } from '@/lib/audit'

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthContext()
    if (ctx) {
      await logAudit({
        ctx,
        action: 'AUTH_LOGOUT',
        entityType: 'USER',
        entityId: ctx.userId,
        ipAddress: getClientIp(req),
      })
    }
    await clearSessionCookie()
    return ok({ loggedOut: true })
  } catch (err) {
    return handleApiError(err)
  }
}
