export interface CloudDatabaseTable {
  table_schema: string
  table_name: string
}

export function shouldBootstrapCloudDemo(env: NodeJS.ProcessEnv) {
  return env.VERCEL === '1' && env.VERCEL_ENV === 'production' && env.DEMO_ROLE_LOGIN === 'true'
}

export function assertSafeInitialMigration(
  tables: CloudDatabaseTable[],
  initialMigrationApplied: boolean
) {
  const publicTables = tables.filter(
    (table) => table.table_schema === 'public' && table.table_name !== '_prisma_migrations'
  )
  if (!initialMigrationApplied && publicTables.length > 0) {
    throw new Error('PostgreSQL đã có bảng public nhưng chưa có migration ban đầu; từ chối tự động migration.')
  }

  const unexpectedTables = tables.filter(
    (table) =>
      table.table_schema !== 'public' &&
      !(table.table_schema === 'ppg' && table.table_name === 'query_stats')
  )
  if (unexpectedTables.length > 0) {
    throw new Error('PostgreSQL có bảng ngoài schema ứng dụng; từ chối tự động migration DEMO.')
  }
}

export function assertEmptyCloudDemoDatabase(nonEmptyTables: string[]) {
  if (nonEmptyTables.length > 0) {
    throw new Error('PostgreSQL có dữ liệu nhưng chưa có dấu seed DEMO; từ chối ghi dữ liệu mẫu.')
  }
}
