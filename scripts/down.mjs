// Derruba só o que a subida desta cópia iniciou. Banco e anexos ficam guardados para a próxima subida.
// Uso: npm run down              (encerra processos e contêiner)
//      npm run down -- --purge   (apaga também o banco e os anexos desta cópia)
import { readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { DATA_DIR, readState, ROOT, writeState } from './copy.mjs'
import { removeDatabase } from './database.mjs'
import { acquireLock, LOCK_FILE } from './lock.mjs'
import { stopProcess } from './processes.mjs'

const args = process.argv.slice(2)
const purge = args.includes('--purge')

try {
  if (args.some((arg) => arg !== '--purge')) throw new Error('opção desconhecida. Uso: npm run down [-- --purge]')
  acquireLock()
  const state = readState()
  await Promise.all(Object.values(state.processes).map(stopProcess))
  writeState({ ...state, processes: {} })
  removeDatabase({ volumes: purge })
  if (purge) {
    // A trava fica até o fim do processo, que a remove ao sair.
    const files = readdirSync(DATA_DIR).map((name) => path.join(DATA_DIR, name))
    for (const file of files.filter((name) => name !== LOCK_FILE)) rmSync(file, { recursive: true, force: true })
  }
  console.log(`Cópia derrubada (${ROOT}).${purge ? ' Banco e anexos apagados.' : ' Banco e anexos guardados; para apagar: npm run down -- --purge'}`)
} catch (error) {
  console.error(`A descida falhou: ${error.message}`)
  process.exitCode = 1
}
