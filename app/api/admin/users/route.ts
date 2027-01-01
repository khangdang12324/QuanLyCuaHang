import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, hashPassword } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'

export async function GET() {
  try {
    const ctx = await requireAuth('admin:users')
    const [memberships, roles, branches, permissions] = await Promise.all([
      prisma.membership.findMany({
        where: { companyId: ctx.companyId, isActive: true, user: { isActive: true } },
        include: {
          user: { select: { id: true, email: true, name: true, phone: true, isActive: true, lastLoginAt: true } },
          role: { select: { id: true, code: true, name: true } },
          branch: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.role.findMany({
        where: { companyId: ctx.companyId },
        include: { permissions: { include: { permission: true } } },
        orderBy: { code: 'asc' },
      }),
      prisma.branch.findMany({ where: { companyId: ctx.companyId, isActive: true } }),
      prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
    ])
    return ok({ memberships, roles, branches, permissions })
  } catch (err) {
    return handleApiError(err)
  }
}

const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  phone: z.string().optional(),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
  roleId: z.string().min(1),
  branchId: z.string().nullable().optional(),
  position: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('admin:users')
    const body = createUserSchema.parse(await req.json())
    const role = await prisma.role.findFirst({ where: { id: body.roleId, companyId: ctx.companyId } })
    if (!role) return fail('Vai trò không thuộc công ty.', 404)

    const email = body.email.trim().toLowerCase()
    const created = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email } })
      if (!user) {
        user = await tx.user.create({
          data: { email, name: body.name.trim(), phone: body.phone || null, passwordHash: hashPassword(body.password) },
        })
      }
      const existingM = await tx.membership.findUnique({
        where: { userId_companyId: { userId: user.id, companyId: ctx.companyId } },
      })
      if (existingM) throw new Error('BUSINESS: Người dùng này đã thuộc doanh nghiệp.')
      return tx.membership.create({
        data: {
          userId: user.id,
          organizationId: ctx.organizationId,
          companyId: ctx.companyId,
          branchId: body.branchId || null,
          roleId: role.id,
          position: body.position || null,
        },
        include: { user: { select: { id: true, email: true, name: true } }, role: true },
      })
    })
    await logAudit({ ctx, action: 'USER_INVITE', entityType: 'USER', entityId: created.userId, after: { email, role: role.code } })
    return ok(created, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
