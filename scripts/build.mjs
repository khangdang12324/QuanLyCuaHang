import { execFileSync } from 'node:child_process'
const run = (file, args = []) => execFileSync(process.execPath, [file, ...args], { stdio: 'inherit' })
run('scripts/prepare-prisma.mjs', process.argv.includes('--postgres') ? ['--postgres'] : [])
run('node_modules/next/dist/bin/next', ['build', '--webpack'])
