// Dependências da cópia, sempre pelo lockfile e só quando algo mudou.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT } from './copy.mjs'

export function installDependencies(project) {
  const cwd = path.join(ROOT, project)
  const stamp = path.join(cwd, 'node_modules', '.balcao-lock')
  const manifests = ['package.json', 'package-lock.json'].map((file) => readFileSync(path.join(cwd, file)))
  const hash = createHash('sha256').update(Buffer.concat(manifests)).digest('hex')
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === hash) return Promise.resolve()

  return new Promise((resolve, reject) => {
    // --include=dev: com NODE_ENV=production no terminal, o npm deixaria de fora as ferramentas.
    const child = spawn('npm', ['ci', '--include=dev', '--no-audit', '--no-fund', '--loglevel=error'], { cwd, stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`npm ci falhou em ${project}/:\n${stderr.trim()}`))
      writeFileSync(stamp, hash)
      resolve()
    })
  })
}
