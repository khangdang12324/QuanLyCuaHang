import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api'
import { NextRequest } from 'next/server'
import { localDemoLoginEnabled } from '@/lib/local-demo-login'

export async function GET(req: NextRequest) {
  const passwordless = localDemoLoginEnabled(req)
  if (!passwordless && (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_MODE !== 'true')) {
    return fail('Not available', 404)
  }

  const memberships = await prisma.membership.findMany({
    where: { isActive: true, company: { isActive: true }, user: { isActive: true, email: { in: ['admin@demo.local', 'manager.q3@demo.local', 'sales1@demo.local'] } } },
    include: {
      user: { select: { email: true, name: true } },
      company: { select: { name: true, companyCode: true } },
      branch: { select: { name: true } },
      role: { select: { code: true, name: true } },
    },
    orderBy: [{ companyId: 'asc' }, { employeeCode: 'asc' }],
    take: 100,
  })

  const seen = new Set<string>()
  const accounts = memberships
    .filter((m) => {
      if (seen.has(m.user.email)) return false
      seen.add(m.user.email)
      return true
    })
    .map((m) => ({
      email: m.user.email,
      name: m.user.name,
      roleCode: m.role.code,
      roleName: m.role.name,
      companyName: m.company.name,
      branchName: m.branch?.name ?? 'Tất cả chi nhánh',
    }))

  return ok({ accounts, passwordless })
}
