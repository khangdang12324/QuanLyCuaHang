import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, handleApiError } from '@/lib/api'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth()
    const filter = req.nextUrl.searchParams.get('filter') || 'all'
    const type = req.nextUrl.searchParams.get('type') || undefined

    const items = await prisma.notification.findMany({
      where: {
        companyId: ctx.companyId,
        OR: [{ userId: null }, { userId: ctx.userId }],
        ...(filter === 'unread' ? { isRead: false } : {}),
        ...(type ? { type } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
    const unreadCount = await prisma.notification.count({
      where: {
        companyId: ctx.companyId,
        isRead: false,
        OR: [{ userId: null }, { userId: ctx.userId }],
      },
    })
    return ok({ items, unreadCount })
  } catch (err) {
    return handleApiError(err)
  }
}

const patchSchema = z.object({
  id: z.string().optional(),
  markAll: z.boolean().optional(),
})

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth()
    const body = patchSchema.parse(await req.json())

    if (body.markAll) {
      await prisma.notification.updateMany({
        where: {
          companyId: ctx.companyId,
          isRead: false,
          OR: [{ userId: null }, { userId: ctx.userId }],
        },
        data: { isRead: true },
      })
    } else if (body.id) {
      await prisma.notification.updateMany({
        where: {
          id: body.id,
          companyId: ctx.companyId,
          OR: [{ userId: null }, { userId: ctx.userId }],
        },
        data: { isRead: true },
      })
    }

    return ok({ updated: true })
  } catch (err) {
    return handleApiError(err)
  }
}
