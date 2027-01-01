import { expect, it, vi, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { readFileSync } from 'node:fs'
import { assertCloudDemoEnvironment, DIRECT_COUNTS } from '../scripts/cloud-demo-data'
import { localDemoLoginEnabled } from '../lib/local-demo-login'
import { databaseEnvironment } from '../scripts/database-environment.mjs'

afterEach(() => vi.unstubAllEnvs())
it('selects PostgreSQL on Vercel and rejects cached/local configuration mistakes', () => {
  expect(databaseEnvironment({ DATABASE_URL: 'file:./dev.db' })).toBe('prisma/schema.prisma')
  expect(databaseEnvironment({ VERCEL: '1', DATABASE_URL: 'postgresql://example.invalid/demo' })).toBe('prisma/postgresql/schema.prisma')
  expect(() => databaseEnvironment({ VERCEL: '1', DATABASE_URL: 'file:./dev.db' })).toThrow()
  expect(() => databaseEnvironment({ VERCEL: '1', DATABASE_URL: 'postgresql://example.invalid/demo', LOCAL_DEMO_LOGIN: 'true' })).toThrow()
})
it('keeps schemas equal except for the datasource provider', () => {
  const local = readFileSync('prisma/schema.prisma', 'utf8').replace(/\r\n/g, '\n')
  const pg = readFileSync('prisma/schema.postgresql.prisma', 'utf8').replace(/\r\n/g, '\n')
  const migrationPg = readFileSync('prisma/postgresql/schema.prisma', 'utf8').replace(/\r\n/g, '\n')
  expect(pg).toBe(local.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"'))
  expect(migrationPg).toBe(pg)
})
it('cannot enable passwordless authentication on Vercel even with a loopback host header', () => {
  vi.stubEnv('VERCEL', '1'); vi.stubEnv('LOCAL_DEMO_LOGIN', 'true')
  expect(localDemoLoginEnabled(new NextRequest('http://localhost/api/auth/login', { headers: { host: 'localhost' } }))).toBe(false)
})
it('requires explicit database confirmation, private password, and disconnected integrations', () => {
  const env: NodeJS.ProcessEnv = { NODE_ENV: 'test', DATABASE_URL: 'postgresql://example.invalid/demo', DEMO_DATABASE_CONFIRM: 'example.invalid/demo', CONFIRM_DEMO_SEED: 'cloud-demo-v1', DEMO_SEED_PASSWORD: 'only-a-test-fixture-password' }
  expect(() => assertCloudDemoEnvironment(env)).not.toThrow()
  for (const patch of [{ DATABASE_URL: 'file:./dev.db' }, { DEMO_DATABASE_CONFIRM: 'other/db' }, { DEMO_SEED_PASSWORD: 'Demo@2026!' }, { CONFIRM_DEMO_SEED: '' }, { KIOTVIET_CLIENT_ID: 'live' }]) {
    expect(() => assertCloudDemoEnvironment({ ...env, ...patch })).toThrow()
  }
  expect(Object.values(DIRECT_COUNTS).reduce((a, b) => a + b, 0)).toBe(502)
})
