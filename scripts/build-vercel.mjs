import { execFileSync } from 'node:child_process'
// No schema mutation or seeding during builds.
execFileSync(process.execPath, ['scripts/build.mjs', '--postgres'], { stdio: 'inherit' })
