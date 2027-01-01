import { ok, fail } from '@/lib/api'
import { NextRequest } from 'next/server'
import {
  CLOUD_DEMO_ROLE_ACCOUNTS,
  LOCAL_DEMO_ROLE_ACCOUNTS,
  demoRoleLoginEnabled,
} from '@/lib/local-demo-login'

export async function GET(req: NextRequest) {
  const passwordless = demoRoleLoginEnabled(req)
  if (!passwordless && (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_MODE !== 'true')) {
    return fail('Not available', 404)
  }

  const accounts = process.env.VERCEL === '1'
    ? CLOUD_DEMO_ROLE_ACCOUNTS
    : LOCAL_DEMO_ROLE_ACCOUNTS

  return ok({ accounts, passwordless })
}
