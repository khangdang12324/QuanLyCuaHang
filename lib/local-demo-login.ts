import type { NextRequest } from 'next/server'

export const CLOUD_DEMO_ID = 'cloud-demo-v1'

export const CLOUD_DEMO_ROLE_ACCOUNTS = [
  { email: 'admin@demo.local', id: `${CLOUD_DEMO_ID}-admin`, roleCode: 'OWNER', label: 'Admin' },
  { email: 'manager@demo.local', id: `${CLOUD_DEMO_ID}-manager`, roleCode: 'BRANCH_MANAGER', label: 'Quản lý' },
  { email: 'tech@demo.local', id: `${CLOUD_DEMO_ID}-tech`, roleCode: 'TECHNICIAN', label: 'Nhân viên' },
] as const

export const LOCAL_DEMO_ROLE_ACCOUNTS = [
  { email: 'admin@demo.local', label: 'Admin' },
  { email: 'manager.td@demo.local', label: 'Quản lý' },
  { email: 'sales1@demo.local', label: 'Nhân viên' },
] as const

export function passwordlessDemoAccount(req: NextRequest, email: string) {
  if (!demoRoleLoginEnabled(req)) return undefined
  const normalizedEmail = email.trim().toLowerCase()
  if (process.env.VERCEL === '1') {
    return CLOUD_DEMO_ROLE_ACCOUNTS.find((account) => account.email === normalizedEmail)
  }
  return LOCAL_DEMO_ROLE_ACCOUNTS.find((account) => account.email === normalizedEmail)
}

export function isIsolatedCloudDemoMembership(
  account: (typeof CLOUD_DEMO_ROLE_ACCOUNTS)[number] | undefined,
  userId: string,
  memberships: Array<{
    companyId: string
    role: { code: string }
    company: {
      id: string
      companyCode: string
      organization: { code: string }
    }
  }>
) {
  return Boolean(
    account &&
    userId === account.id &&
    memberships.length === 1 &&
    memberships[0].companyId === CLOUD_DEMO_ID &&
    memberships[0].company.id === CLOUD_DEMO_ID &&
    memberships[0].company.companyCode === 'CLOUD-DEMO' &&
    memberships[0].company.organization.code === 'CLOUD-DEMO' &&
    memberships[0].role.code === account.roleCode
  )
}

// Explicit opt-in for the loopback-only local demo server, including next start.
export function localDemoLoginEnabled(req: NextRequest) {
  if (process.env.VERCEL === '1') return false
  if (process.env.LOCAL_DEMO_LOGIN !== 'true') return false
  const host = req.headers.get('host')?.split(':')[0]
  if (!host || !['localhost', '127.0.0.1'].includes(host)) return false
  const origin = req.headers.get('origin')
  if (origin && origin !== `http://${req.headers.get('host')}`) return false
  return true
}

// Explicit opt-in for the 3-role one-click DEMO selector (including Vercel demo deployments).
// Only enable this when the deployment holds strictly demo/mock data.
export function demoRoleLoginEnabled(req: NextRequest) {
  return localDemoLoginEnabled(req) || process.env.DEMO_ROLE_LOGIN === 'true'
}
