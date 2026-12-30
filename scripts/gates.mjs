// Roda todas as verificações, sem parar na primeira falha, e termina com uma linha por violação.
// Uso: npm run gates            (todas)
//      npm run gates -- G1 G2   (só essas regras)
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RULES = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11', 'G12']
const SOURCE_FILE = /\.[cm]?[jt]sx?$/
const UNUSED = {
  files: 'arquivo sem uso',
  exports: 'export sem uso',
  nsExports: 'export sem uso',
  types: 'tipo exportado sem uso',
  nsTypes: 'tipo exportado sem uso',
  dependencies: 'dependência sem uso',
  devDependencies: 'dependência sem uso',
}

const bin = (project, file) => path.join(ROOT, project, 'node_modules', file)
const relative = (file) => path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join('/')
const firstLine = (text) => text.trim().split('\n')[0]

function runNode(args, cwd = '.') {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: path.join(ROOT, cwd), env: { ...process.env, NO_COLOR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => (stdout += chunk))
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('close', (code) => resolve({ code, stdout, stderr, output: `${stdout}\n${stderr}` }))
  })
}

async function typecheck(project) {
  // skipLibCheck calaria também os .d.ts do projeto. Ligada a checagem, só erro dentro de node_modules é ignorado.
  const { code, output } = await runNode([bin(project, 'typescript/bin/tsc'), '--noEmit', '--pretty', 'false', '--skipLibCheck', 'false'], project)
  const violations = output.split('\n').flatMap((line) => {
    const match = line.match(/^(\S.*?)\((\d+),\d+\): error (.*)$/)
    return match ? [{ id: 'G1', file: `${project}/${match[1]}`, detail: `linha ${match[2]}: ${match[3]}` }] : []
  })
  const own = violations.filter(({ file }) => !file.includes('node_modules/'))
  return { failed: code !== 0 && !violations.length, violations: own, output, configFile: `${project}/tsconfig.json` }
}

async function lint() {
  const { code, stdout, output } = await runNode([bin('', 'eslint/bin/eslint.js'), '--format', 'json', '--max-warnings', '0', 'api', 'web'])
  const report = parse(stdout)
  const violations = (report ?? []).flatMap(({ filePath, messages }) =>
    messages.map(({ ruleId, line, message }) => ({
      id: ruleId?.match(/^balcao\/(G\d+)-/)?.[1] ?? 'G2',
      file: relative(filePath),
      detail: `linha ${line ?? 1}: ${firstLine(message)}${ruleId ? ` (${ruleId})` : ''}`,
    })),
  )
  return { failed: !report || code !== 0, violations, output, configFile: 'eslint.config.mjs' }
}

async function unitTests() {
  const dir = mkdtempSync(path.join(tmpdir(), 'balcao-gates-'))
  const reportFile = path.join(dir, 'vitest.json')
  const { code, output } = await runNode([bin('api', 'vitest/vitest.mjs'), 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${reportFile}`], 'api')
  const results = existsSync(reportFile) ? parse(readFileSync(reportFile, 'utf8'))?.testResults : undefined
  rmSync(dir, { recursive: true })
  const violations = (results ?? []).flatMap(({ name, status, message, assertionResults }) => {
    // Teste pulado (`it.skip`, `it.todo`) também conta: a regra pede que todos rodem.
    const details = assertionResults
      .filter((test) => test.status !== 'passed')
      .map((test) => `${test.fullName}: ${test.status === 'failed' ? firstLine(test.failureMessages[0] ?? '') : 'teste não executado'}`)
    if (!details.length && status !== 'passed') details.push(firstLine(message))
    return details.map((detail) => ({ id: 'G3', file: relative(name), detail }))
  })
  const suspect = output.match(/src\/\S+?\.test\.ts/)?.[0]
  return { failed: !results || code !== 0, violations, output, configFile: suspect ? `api/${suspect}` : 'api/vitest.config.mts' }
}

async function dependencyRules() {
  const sources = ['api', 'web'].flatMap((project) =>
    readdirSync(path.join(ROOT, project), { withFileTypes: true })
      .filter((entry) => (entry.isDirectory() ? !['node_modules', 'dist'].includes(entry.name) : SOURCE_FILE.test(entry.name)))
      .map(({ name }) => `${project}/${name}`),
  )
  const { code, stdout, output } = await runNode([bin('', 'dependency-cruiser/bin/dependency-cruiser.mjs'), '--config', '.dependency-cruiser.cjs', '--output-type', 'json', ...sources])
  const report = parse(stdout)?.summary?.violations
  const violations = (report ?? []).flatMap(({ rule, from, to, cycle }) => {
    if (!cycle) return [{ id: rule.name, file: from, detail: `importa ${to}` }]
    // A ferramenta acusa cada ciclo uma vez só; a lista final traz todos os arquivos dele.
    const members = cycle.map(({ name }) => name)
    return members.map((file) => ({ id: rule.name, file, detail: `import circular: ${[...members, members[0]].join(' -> ')}` }))
  })
  return { failed: !report || code !== 0, violations, output, configFile: '.dependency-cruiser.cjs' }
}

async function unusedCode(project) {
  const { code, stdout, output } = await runNode([bin('', 'knip/bin/knip.js'), '--directory', project, '--include', Object.keys(UNUSED).join(','), '--reporter', 'json', '--no-progress'])
  const report = parse(stdout)?.issues
  const violations = (report ?? []).flatMap((issue) =>
    Object.entries(UNUSED).flatMap(([type, label]) =>
      (issue[type] ?? []).map(({ name, line }) => ({ id: 'G10', file: `${project}/${issue.file}`, detail: type === 'files' ? label : `${line ? `linha ${line}: ` : ''}${label}: ${name}` })),
    ),
  )
  return { failed: !report || code !== 0, violations, output, configFile: `${project}/knip.json` }
}

// Relatório ilegível vira undefined, e a verificação conta como falha mesmo que a ferramenta saia com 0.
function parse(text) {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const CHECKS = [
  { name: 'tipos da API', rules: ['G1'], run: () => typecheck('api') },
  { name: 'tipos do front', rules: ['G1'], run: () => typecheck('web') },
  { name: 'lint', rules: ['G2', 'G4', 'G5', 'G6', 'G7', 'G8', 'G12'], run: lint },
  { name: 'testes unitários', rules: ['G3'], run: unitTests },
  { name: 'dependências entre módulos', rules: ['G4', 'G6', 'G7', 'G8', 'G9', 'G11'], run: dependencyRules },
  { name: 'código sem uso na API', rules: ['G10'], run: () => unusedCode('api') },
  { name: 'código sem uso no front', rules: ['G10'], run: () => unusedCode('web') },
]

const selected = process.argv.slice(2)
const unknown = selected.filter((id) => !RULES.includes(id))
if (unknown.length) {
  console.error(`Regra desconhecida: ${unknown.join(', ')}. Use ${RULES.join(', ')}.`)
  process.exit(2)
}
const missing = ['.', 'api', 'web'].filter((project) => !existsSync(path.join(ROOT, project, 'node_modules')))
if (missing.length) {
  console.error('Faltam dependências. Rode `npm run up` antes dos gates.')
  process.exit(2)
}

const isSelected = (id) => !selected.length || selected.includes(id)
const outcomes = await Promise.all(
  CHECKS.filter(({ rules }) => rules.some(isSelected)).map(async ({ name, rules, run }) => {
    const { failed, violations, output, configFile } = await run().catch((error) => ({ failed: true, violations: [], output: error.stack, configFile: 'scripts/gates.mjs' }))
    // Ferramenta que falhou sem violação reconhecida não pode passar em silêncio.
    if (failed && !violations.length) {
      console.log(`${output.trim()}\n`)
      violations.push({ id: rules.find(isSelected), file: configFile, detail: `${name}: a ferramenta falhou, veja a saída acima` })
    }
    const relevant = violations.filter(({ id }) => isSelected(id) || !rules.includes(id))
    console.log(`${relevant.length ? 'falhou' : 'ok    '}  ${name} (${rules.filter(isSelected).join(', ')})`)
    return relevant
  }),
)

const found = outcomes.flat().sort((a, b) => RULES.indexOf(a.id) - RULES.indexOf(b.id) || a.file.localeCompare(b.file))
if (!found.length) {
  console.log('\nGates: nenhuma violação.')
} else {
  console.log(`\nGates: ${found.length} violação(ões)`)
  for (const { id, file, detail } of found) console.log(`${id} ${file} ${detail}`)
  process.exitCode = 1
}
