import type { NextRequest } from 'next/server'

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
