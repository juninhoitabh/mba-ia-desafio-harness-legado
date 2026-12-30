// Roda a suíte caixa-preta contra a API desta cópia, que precisa estar no ar.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { readState, ROOT } from './copy.mjs'
import { installDependencies } from './install.mjs'

const { ports } = readState()
if (!ports.api) {
  console.error('Esta cópia ainda não subiu. Rode npm run up.')
  process.exit(1)
}
await installDependencies('blackbox')
const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--no-file-parallelism'], {
  cwd: path.join(ROOT, 'blackbox'),
  env: { ...process.env, API_URL: `http://localhost:${ports.api}` },
  stdio: 'inherit',
})
process.exitCode = status ?? 1
