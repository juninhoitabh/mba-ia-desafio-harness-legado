// Uma subida ou descida por vez em cada cópia.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DATA_DIR } from './copy.mjs'

export const LOCK_FILE = path.join(DATA_DIR, 'lock')

function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export function acquireLock() {
  mkdirSync(DATA_DIR, { recursive: true })
  try {
    writeFileSync(LOCK_FILE, String(process.pid), { flag: 'wx' })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const owner = Number(readFileSync(LOCK_FILE, 'utf8'))
    if (owner && isAlive(owner)) throw new Error(`outra subida ou descida desta cópia está em andamento (PID ${owner})`)
    // Quem criou a trava morreu sem removê-la.
    rmSync(LOCK_FILE, { force: true })
    return acquireLock()
  }
  process.on('exit', () => rmSync(LOCK_FILE, { force: true }))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1))
}
