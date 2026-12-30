// Processos de longa duração da cópia: sobem soltos do terminal e só são encerrados se ainda forem os mesmos.
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, openSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { ROOT } from './copy.mjs'

const STOP_TIMEOUT_MS = 5000

export function startProcess(args, { cwd, env, logFile }) {
  const log = openSync(logFile, 'w')
  const child = spawn(process.execPath, args, { cwd, env, detached: true, stdio: ['ignore', log, log] })
  closeSync(log)
  child.unref()
  return child.pid
}

// O sistema reaproveita PIDs: o grupo só é desta cópia se algum comando dele roda a partir da pasta dela.
function isOurs(pid) {
  const processes = execFileSync('ps', ['-axww', '-o', 'pgid=,command='], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return processes.split('\n').some((line) => {
    const [, group, command] = line.match(/^\s*(\d+)\s+(.*)$/) ?? []
    return Number(group) === pid && command.includes(`${ROOT}/`)
  })
}

export const isRunning = (pid) => Boolean(pid) && isOurs(pid)

function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal)
  } catch (error) {
    // O grupo pode terminar sozinho entre a conferência e o sinal.
    if (error.code !== 'ESRCH') throw error
  }
}

export async function stopProcess(pid) {
  if (!isRunning(pid)) return
  signalGroup(pid, 'SIGTERM')
  const deadline = Date.now() + STOP_TIMEOUT_MS
  while (isRunning(pid)) {
    if (Date.now() > deadline) signalGroup(pid, 'SIGKILL')
    await sleep(100)
  }
}
