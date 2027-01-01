import type { NextRequest } from 'next/server'

export const DEMO_ROLE_EMAILS = ['admin@demo.local', 'manager.q3@demo.local', 'sales1@demo.local'] as const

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
