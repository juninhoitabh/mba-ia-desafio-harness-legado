// Identidade desta cópia do repositório: nome, pastas, estado e portas.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'

export const ROOT = realpathSync(path.resolve(import.meta.dirname, '..'))
export const DATA_DIR = path.join(ROOT, '.balcao')
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
export const LOG_DIR = path.join(DATA_DIR, 'logs')

const STATE_FILE = path.join(DATA_DIR, 'state.json')
const FIRST_PORT = 20000
const PORT_RANGE = 10000
const hash = createHash('sha256').update(ROOT).digest('hex')
const slug = path.basename(ROOT).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24)

// O caminho entra no nome: duas pastas com o mesmo nome continuam sendo cópias diferentes.
export const PROJECT = ['balcao', slug, hash.slice(0, 8)].filter(Boolean).join('-')
export const DATABASE = PROJECT.replaceAll('-', '_')

export function readState() {
  const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : null
  // Pasta duplicada com `cp -r` traz o estado da original: portas e processos dela não são desta cópia.
  return state?.root === ROOT ? state : { root: ROOT, ports: {}, processes: {} }
}

export function writeState(state) {
  mkdirSync(DATA_DIR, { recursive: true })
  // Troca atômica: uma interrupção no meio não pode perder a lista de processos a encerrar.
  writeFileSync(`${STATE_FILE}.tmp`, `${JSON.stringify(state, null, 2)}\n`)
  renameSync(`${STATE_FILE}.tmp`, STATE_FILE)
}

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = createServer()
    // Sem IPv6 na máquina, o endereço não existe e portanto não há conflito nele.
    server.once('error', ({ code }) => resolve(code === 'EADDRNOTAVAIL' || code === 'EAFNOSUPPORT'))
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(true)))
  })
}

async function isFree(port) {
  // No macOS, uma porta presa só em 127.0.0.1 ainda parece livre em 0.0.0.0. Por isso, um endereço por vez.
  for (const host of ['127.0.0.1', '::1', '0.0.0.0', '::']) {
    if (!(await canListen(port, host))) return false
  }
  return true
}

/** Mantém a porta anterior se ela continua livre; senão, procura a partir de um ponto próprio desta cópia. */
export async function choosePort(previous, taken) {
  if (previous && !taken.includes(previous) && (await isFree(previous))) return previous
  const start = parseInt(hash.slice(8, 14), 16) % PORT_RANGE
  for (let i = 0; i < PORT_RANGE; i++) {
    const port = FIRST_PORT + ((start + i) % PORT_RANGE)
    if (!taken.includes(port) && (await isFree(port))) return port
  }
  throw new Error(`nenhuma porta livre entre ${FIRST_PORT} e ${FIRST_PORT + PORT_RANGE - 1}`)
}
