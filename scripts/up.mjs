// Sobe esta cópia inteira: banco, migrations, seed, API, worker e front. Pode rodar quantas vezes for preciso.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { choosePort, DATABASE, LOG_DIR, readState, ROOT, UPLOAD_DIR, writeState } from './copy.mjs'
import { databaseUrl, publishedPort, startDatabase } from './database.mjs'
import { writeEnvFile } from './env-files.mjs'
import { installDependencies } from './install.mjs'
import { acquireLock } from './lock.mjs'
import { isRunning, startProcess, stopProcess } from './processes.mjs'

const READY_TIMEOUT_MS = 60_000
const API_DIR = path.join(ROOT, 'api')
const WEB_DIR = path.join(ROOT, 'web')
const TSX = path.join(API_DIR, 'node_modules/tsx/dist/cli.mjs')
const PRISMA = path.join(API_DIR, 'node_modules/prisma/build/index.js')
const VITE = path.join(WEB_DIR, 'node_modules/vite/bin/vite.js')

const step = (text) => console.log(`- ${text}`)

function run(command, args, options) {
  const { status, stdout, stderr, error } = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', ...options })
  if (error) throw error
  if (status !== 0) throw new Error(`${path.basename(args[0])} ${args.slice(1).join(' ')} falhou:\n${stdout}${stderr}`)
}

// Worktrees dividem o mesmo .git/config: duas subidas juntas disputam a trava do Git, então só grava se falta.
async function enableHook() {
  const git = (...args) => spawnSync('git', ['config', ...args], { cwd: ROOT, encoding: 'utf8' })
  for (let attempt = 0; attempt < 10; attempt++) {
    if (git('--get', 'core.hooksPath').stdout.trim() === '.githooks') return
    git('core.hooksPath', '.githooks')
    await sleep(200)
  }
  throw new Error('não consegui ativar o hook de commit (git config core.hooksPath .githooks)')
}

async function responds(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok
  } catch {
    return false
  }
}

// O log prova que quem atende na porta é o processo desta cópia, e não outro que já estava nela.
async function waitUntilReady({ name, pid, logFile, marker, url }) {
  const deadline = Date.now() + READY_TIMEOUT_MS
  while (isRunning(pid) && Date.now() < deadline) {
    if (readFileSync(logFile, 'utf8').includes(marker) && (!url || (await responds(url)))) return
    await sleep(200)
  }
  const tail = readFileSync(logFile, 'utf8').trim().split('\n').slice(-20).join('\n')
  throw new Error(`${name} não ficou no ar. Fim de ${path.relative(ROOT, logFile)}:\n${tail}`)
}

async function up() {
  acquireLock()
  const state = readState()

  step('encerrando processos da subida anterior, se houver')
  await Promise.all(Object.values(state.processes).map(stopProcess))
  state.processes = {}

  step('escolhendo portas')
  const db = publishedPort() ?? (await choosePort(state.ports.db, []))
  const api = await choosePort(state.ports.api, [db])
  const web = await choosePort(state.ports.web, [db, api])
  state.ports = { db, api, web }
  writeState(state)

  step('instalando dependências (demora só na primeira vez)')
  await Promise.all(['.', 'api', 'web'].map(installDependencies))
  await enableHook()

  step(`subindo o Postgres em 127.0.0.1:${db}`)
  startDatabase(db)

  mkdirSync(UPLOAD_DIR, { recursive: true })
  mkdirSync(LOG_DIR, { recursive: true })
  const apiUrl = `http://localhost:${api}`
  const webUrl = `http://localhost:${web}`
  const testDatabaseUrl = databaseUrl(db, `${DATABASE}_test`)
  // O .env vence o terminal: um DATABASE_URL exportado não pode levar esta cópia para outro banco.
  const apiEnv = {
    ...process.env,
    ...writeEnvFile('api', { DATABASE_URL: databaseUrl(db), DATABASE_URL_TEST: testDatabaseUrl, PORT: api, WEB_ORIGIN: webUrl, UPLOAD_DIR }),
  }
  const webEnv = { ...process.env, ...writeEnvFile('web', { VITE_API_URL: apiUrl, WEB_PORT: web }) }

  step('aplicando migrations e seed')
  run(process.execPath, [PRISMA, 'generate'], { cwd: API_DIR, env: apiEnv })
  run(process.execPath, [PRISMA, 'migrate', 'deploy'], { cwd: API_DIR, env: apiEnv })
  run(process.execPath, [PRISMA, 'migrate', 'deploy'], { cwd: API_DIR, env: { ...apiEnv, DATABASE_URL: testDatabaseUrl } })
  run(process.execPath, [TSX, 'prisma/seed.ts'], { cwd: API_DIR, env: apiEnv })

  step('subindo API, worker e front')
  const definitions = [
    { name: 'api', args: [TSX, 'watch', 'src/main.ts'], cwd: API_DIR, env: apiEnv, marker: 'API rodando', url: `${apiUrl}/api/health` },
    { name: 'worker', args: [TSX, 'watch', 'src/jobs/triage-worker.ts'], cwd: API_DIR, env: apiEnv, marker: 'worker de triagem rodando' },
    { name: 'web', args: [VITE], cwd: WEB_DIR, env: webEnv, marker: 'Local:', url: webUrl },
  ]
  try {
    const services = definitions.map((service) => {
      const logFile = path.join(LOG_DIR, `${service.name}.log`)
      const pid = startProcess(service.args, { cwd: service.cwd, env: service.env, logFile })
      state.processes[service.name] = pid
      writeState(state)
      return { ...service, pid, logFile }
    })
    await Promise.all(services.map(waitUntilReady))
  } catch (error) {
    await Promise.all(Object.values(state.processes).map(stopProcess))
    throw error
  }

  console.log(`
Balcão no ar nesta cópia (${ROOT})

  Front    ${webUrl}
  API      ${apiUrl}
  Banco    ${DATABASE} em 127.0.0.1:${db} (${databaseUrl(db)})
  Anexos   ${UPLOAD_DIR}
  Logs     ${LOG_DIR}

Para derrubar: npm run down`)
}

try {
  await up()
} catch (error) {
  console.error(`\nA subida falhou: ${error.message}\n\nCorrija e rode npm run up de novo, ou npm run down para limpar.`)
  process.exitCode = 1
}
