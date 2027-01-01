import { afterEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { localDemoLoginEnabled } from '@/lib/local-demo-login'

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
