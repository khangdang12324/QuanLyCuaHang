export function databaseEnvironment(env, postgres = false) {
  const cloud = env.VERCEL === '1' || postgres
  const url = env.DATABASE_URL || ''
  if (cloud) {
    if (!/^postgres(ql)?:\/\//.test(url)) {
      throw new Error('Vercel cần DATABASE_URL kết nối PostgreSQL (postgresql:// hoặc postgres://).')
    }
    for (const name of ['LOCAL_DEMO_LOGIN', 'ALLOW_DEMO_MODE', 'FORCE_INSECURE_COOKIE']) {
      if (env[name] === 'true') throw new Error(`Phải tắt ${name} trên Vercel.`)
    }
  } else if (url && !url.startsWith('file:')) {
    throw new Error('Local mặc định dùng SQLite. Dùng build:vercel khi kiểm thử PostgreSQL.')
  }
  return cloud ? 'prisma/postgresql/schema.prisma' : 'prisma/schema.prisma'
}
