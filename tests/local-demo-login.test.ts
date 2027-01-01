import { afterEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { handleApiError } from '@/lib/api'
import {
  CLOUD_DEMO_ROLE_ACCOUNTS,
  isIsolatedCloudDemoMembership,
  localDemoLoginEnabled,
  passwordlessDemoAccount,
} from '@/lib/local-demo-login'

afterEach(() => vi.unstubAllEnvs())
const request = (host: string, origin?: string) => new NextRequest(`http://${host}/api/auth/login`, { headers: { host, ...(origin ? { origin } : {}) } })
it('requires explicit local opt-in and rejects remote hosts and foreign origins', () => {
  vi.stubEnv('LOCAL_DEMO_LOGIN', 'false')
  expect(localDemoLoginEnabled(request('127.0.0.1:3000'))).toBe(false)
  vi.stubEnv('LOCAL_DEMO_LOGIN', 'true')
  expect(localDemoLoginEnabled(request('127.0.0.1:3000', 'http://127.0.0.1:3000'))).toBe(true)
  expect(localDemoLoginEnabled(request('localhost:3000'))).toBe(true)
  expect(localDemoLoginEnabled(request('shop.example.com'))).toBe(false)
  expect(localDemoLoginEnabled(request('127.0.0.1:3000', 'https://other.example.com'))).toBe(false)
})

it('limits Vercel passwordless roles to the isolated synthetic tenant', () => {
  vi.stubEnv('VERCEL', '1')
  vi.stubEnv('DEMO_ROLE_LOGIN', 'true')
  const account = CLOUD_DEMO_ROLE_ACCOUNTS[1]
  const membership = {
    companyId: 'cloud-demo-v1',
    role: { code: 'BRANCH_MANAGER' },
    company: {
      id: 'cloud-demo-v1',
      companyCode: 'CLOUD-DEMO',
      organization: { code: 'CLOUD-DEMO' },
    },
  }

  expect(passwordlessDemoAccount(request('shop.example.com'), account.email)).toEqual(account)
  expect(isIsolatedCloudDemoMembership(account, account.id, [membership])).toBe(true)
  expect(isIsolatedCloudDemoMembership(account, 'real-user-id', [membership])).toBe(false)
  expect(isIsolatedCloudDemoMembership(account, account.id, [{ ...membership, companyId: 'real-company' }])).toBe(false)
  expect(isIsolatedCloudDemoMembership(account, account.id, [membership, membership])).toBe(false)
  expect(passwordlessDemoAccount(request('shop.example.com'), 'manager.td@demo.local')).toBeUndefined()
})

it('reports PostgreSQL connection and schema errors as unavailable without a success-shaped response', async () => {
  for (const code of ['P1001', 'P2021']) {
    const response = handleApiError({ code })
    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('PostgreSQL'),
    })
  }
})
