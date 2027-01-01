import { expect, it } from 'vitest'
import {
  assertEmptyCloudDemoDatabase,
  assertSafeInitialMigration,
  shouldBootstrapCloudDemo,
} from '../scripts/cloud-database-safety'

it('bootstraps only the explicitly enabled Vercel production demo', () => {
  expect(shouldBootstrapCloudDemo({ NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production', DEMO_ROLE_LOGIN: 'true' })).toBe(true)
  expect(shouldBootstrapCloudDemo({ NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'preview', DEMO_ROLE_LOGIN: 'true' })).toBe(false)
  expect(shouldBootstrapCloudDemo({ NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production', DEMO_ROLE_LOGIN: 'false' })).toBe(false)
})

it('allows a new migration only on an empty public schema and the known Prisma metadata table', () => {
  expect(() =>
    assertSafeInitialMigration([{ table_schema: 'ppg', table_name: 'query_stats' }], false)
  ).not.toThrow()
  expect(() =>
    assertSafeInitialMigration([{ table_schema: 'public', table_name: 'Membership' }], false)
  ).toThrow(/đã có bảng public/)
  expect(() =>
    assertSafeInitialMigration([{ table_schema: 'public', table_name: '_prisma_migrations' }], false)
  ).not.toThrow()
  expect(() =>
    assertSafeInitialMigration([{ table_schema: 'custom', table_name: 'records' }], true)
  ).toThrow(/ngoài schema ứng dụng/)
})

it('refuses to add synthetic data to a non-empty application database', () => {
  expect(() => assertEmptyCloudDemoDatabase([])).not.toThrow()
  expect(() => assertEmptyCloudDemoDatabase(['User'])).toThrow(/từ chối ghi dữ liệu mẫu/)
})
