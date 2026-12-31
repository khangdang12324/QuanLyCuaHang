import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ok, fail, handleApiError } from '@/lib/api'

export async function GET() {
  try {
    const ctx = await getAuthContext()
    if (!ctx) return fail('Chưa đăng nhập', 401)

    const [branches, warehouses, unreadNotifications, pendingB2B] = await Promise.all([
      prisma.branch.findMany({
        where: {
          companyId: ctx.companyId,
          isActive: true,
          ...(!ctx.canAccessAllBranches && ctx.membershipBranchId
            ? { id: ctx.membershipBranchId }
            : {}),
        },
        orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
      }),
      prisma.warehouse.findMany({
        where: {
          companyId: ctx.companyId,
          isActive: true,
          ...(!ctx.canAccessAllBranches && ctx.membershipBranchId
            ? { branchId: ctx.membershipBranchId }
            : {}),
        },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
      }),
      prisma.notification.count({
        where: {
          companyId: ctx.companyId,
          isRead: false,
          OR: [{ userId: null }, { userId: ctx.userId }],
        },
      }),
      prisma.businessTransaction.count({
        where: {
          receiverCompanyId: ctx.companyId,
          status: { in: ['SUBMITTED', 'PENDING_APPROVAL'] },
        },
      }),
    ])

    return ok({
      user: {
        id: ctx.userId,
        email: ctx.email,
        name: ctx.userName,
        isSuperAdmin: ctx.isSuperAdmin,
        roleCode: ctx.roleCode,
        roleName: ctx.roleName,
      },
      company: {
        id: ctx.companyId,
        companyCode: ctx.companyCode,
        name: ctx.companyName,
      },
      activeBranchId: ctx.branchId,
      canAccessAllBranches: ctx.canAccessAllBranches,
      permissions: [...ctx.permissions],
      companies: ctx.companies,
      branches,
      warehouses,
      badges: {
        unreadNotifications,
        pendingB2B,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
