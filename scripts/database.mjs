// Postgres desta cópia: um projeto do Compose com contêiner, rede e volume próprios.
import { spawnSync } from 'node:child_process'
import { DATABASE, PROJECT, ROOT } from './copy.mjs'

function compose(args, port) {
  const result = spawnSync('docker', ['compose', '-f', 'docker-compose.yml', '-p', PROJECT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, BALCAO_DB_NAME: DATABASE, BALCAO_DB_PORT: String(port ?? 0) },
  })
  if (result.error) throw new Error('não encontrei o Docker: instale-o e tente de novo')
  if (result.status !== 0) throw new Error(`docker compose ${args[0]} falhou:\n${result.stderr.trim()}`)
  return result.stdout.trim()
}

export const databaseUrl = (port, name = DATABASE) => `postgresql://balcao:balcao@127.0.0.1:${port}/${name}`

/** Porta publicada pelo contêiner desta cópia, ou undefined se ele não está no ar. */
export function publishedPort() {
  if (!compose(['ps', '--status', 'running', '-q', 'db'])) return undefined
  return Number(compose(['port', 'db', '5432']).split(':').pop())
}

export const startDatabase = (port) => compose(['up', '-d', '--wait', '--wait-timeout', '90'], port)

/** Remove contêiner e rede, e o volume se pedido. Só alcança o projeto desta cópia. */
export const removeDatabase = ({ volumes }) => compose(['down', '--remove-orphans', ...(volumes ? ['--volumes'] : [])])
