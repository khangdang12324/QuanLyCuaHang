import { execFileSync } from 'node:child_process'
const run = (file, args = []) => execFileSync(process.execPath, [file, ...args], { stdio: 'inherit' })
const postgres = process.argv.includes('--postgres')
run('scripts/prepare-prisma.mjs', postgres ? ['--postgres'] : [])
if (postgres) run('node_modules/tsx/dist/cli.mjs', ['scripts/prepare-cloud-demo.ts'])
run('node_modules/next/dist/bin/next', ['build', '--webpack'])
