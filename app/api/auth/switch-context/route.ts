import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'

const switchSchema = z.object({
  companyId: z.string().optional(),
  branchId: z.string().nullable().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth()
    const body = switchSchema.parse(await req.json())

    let nextCompanyId = ctx.companyId
    let nextBranchId = ctx.branchId

    if (body.companyId && body.companyId !== ctx.companyId) {
      const membership = await prisma.membership.findUnique({
        where: { userId_companyId: { userId: ctx.userId, companyId: body.companyId } },
        include: { company: true, role: { include: { permissions: { include: { permission: true } } } } },
      })
      if (!membership || !membership.isActive || !membership.company.isActive) {
        return fail('Bạn không có quyền truy cập doanh nghiệp này.', 403)
      }
      nextCompanyId = membership.companyId
      const perms = new Set(membership.role.permissions.map((p) => p.permission.code))
      nextBranchId =
        membership.branchId && !perms.has('admin:branches_all')
          ? membership.branchId
          : null
    } else if (body.branchId !== undefined) {
      if (!ctx.canAccessAllBranches && ctx.membershipBranchId && body.branchId !== ctx.membershipBranchId) {
        return fail('Bạn chỉ được phép truy cập chi nhánh đã được phân công.', 403)
      }
      if (body.branchId && body.branchId !== 'ALL') {
        const branch = await prisma.branch.findFirst({
          where: { id: body.branchId, companyId: nextCompanyId, isActive: true },
        })
        if (!branch) return fail('Chi nhánh không thuộc công ty hiện tại.', 404)
        nextBranchId = branch.id
      } else {
        nextBranchId = null
      }
    }

    await prisma.session.update({
      where: { id: ctx.sessionId },
      data: {
        activeCompanyId: nextCompanyId,
        activeBranchId: nextBranchId,
      },
    })

    await logAudit({
      ctx,
      action: 'AUTH_SWITCH_CONTEXT',
      entityType: 'SESSION',
      entityId: ctx.sessionId,
      after: { companyId: nextCompanyId, branchId: nextBranchId },
    })

    return ok({ companyId: nextCompanyId, branchId: nextBranchId })
  } catch (err) {
    return handleApiError(err)
  }
}
