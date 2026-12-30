// Grava nos .env os valores desta cópia e preserva o resto do arquivo (ex.: AI_MODE, OPENAI_API_KEY).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { ROOT } from './copy.mjs'

// Aspas simples primeiro: nelas nada é interpretado, nem \n nem $.
function quote(value) {
  const mark = ["'", '"', '`'].find((candidate) => !String(value).includes(candidate))
  if (!mark) throw new Error(`caminho com os três tipos de aspas não cabe no .env: ${value}`)
  return `${mark}${value}${mark}`
}

export function writeEnvFile(project, managed) {
  const file = path.join(ROOT, project, '.env')
  const lines = readFileSync(existsSync(file) ? file : `${file}.example`, 'utf8').trimEnd().split('\n')
  const kept = lines.filter((line) => !Object.keys(managed).some((key) => new RegExp(`^\\s*(export\\s+)?${key}\\s*=`).test(line)))
  const content = [...kept, ...Object.entries(managed).map(([key, value]) => `${key}=${quote(value)}`)].join('\n')
  writeFileSync(file, `${content}\n`)
  return parseEnv(content)
}
