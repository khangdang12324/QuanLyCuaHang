import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { databaseEnvironment } from './database-environment.mjs'

const require = createRequire(import.meta.url)
require('@next/env').loadEnvConfig(process.cwd())
const schema = databaseEnvironment(process.env, process.argv.includes('--postgres'))
if (schema.includes('postgresql')) {
  execFileSync(process.execPath, ['scripts/sync-pg-schema.mjs'], { stdio: 'inherit' })
}
execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'generate', `--schema=${schema}`], { stdio: 'inherit' })
// Fail the build if a cached client with the wrong provider survived generation.
const { Prisma } = require('@prisma/client')
const expected = schema.includes('postgresql') ? 'postgresql' : 'sqlite'
if (!Prisma.prismaVersion.client || !require('node:fs').readFileSync('node_modules/.prisma/client/schema.prisma', 'utf8').includes(`provider = "${expected}"`)) {
  throw new Error('Generated Prisma Client does not match the selected database provider.')
}
console.log(`Prisma Client ready: ${expected}`)
