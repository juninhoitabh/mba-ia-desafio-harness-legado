// Regras locais do ESLint: G5 (ambiente só em config/), G8 (caminho da API fora de um import),
// import que o dependency-cruiser não consegue seguir (G4, G6, G7, G8) e G12 (sem endereço fixo).
import path from 'node:path'

const API_DIR = path.resolve(import.meta.dirname, '../api') + path.sep
const PROCESS_MODULES = new Set(['process', 'node:process'])
const LOADER_MODULES = new Set(['module', 'node:module'])
const LOADER_EXPORTS = new Set(['createRequire', 'default', 'Module'])
const GLOBAL_OBJECTS = new Set(['globalThis', 'global'])
const FIXED_ADDRESS = /(^|:\/\/|@)(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\])(:(\d|$)|\/|$)|^\/tmp(\/|$)/i

const staticText = (node) => (node?.type === 'TemplateLiteral' && !node.expressions.length ? node.quasis[0].value.cooked : node?.value)
const isPlainAccess = (node, object) => node?.type === 'MemberExpression' && node.object === object && !node.computed && node.property.name !== 'env'

const processEnv = {
  meta: { type: 'problem', schema: [], messages: { env: 'variável de ambiente fora de api/src/config/: importe `env` de config/env' } },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'env' })
    const checkSource = (node, source) => {
      if (PROCESS_MODULES.has(staticText(source?.type === 'TSLiteralType' ? source.literal : source))) report(node)
    }
    // Importar pelo nome outro membro, como `Platform`, não dá acesso ao ambiente.
    const givesEnv = ({ type, imported }) => type !== 'ImportSpecifier' || ['env', 'default'].includes(imported.name ?? imported.value)
    return {
      // Qualquer uso de `process` que não seja `process.<membro>` pode virar um apelido para process.env.
      'Program:exit'() {
        const { through, variables } = context.sourceCode.scopeManager.globalScope
        // `globalThis` pode vir declarado pela lib do TypeScript, e aí não aparece em `through`.
        for (const { identifier } of [...through, ...variables.flatMap((v) => (v.defs.length ? [] : v.references))]) {
          const { parent } = identifier
          if (identifier.name === 'process') {
            const isOtherType = parent.type === 'TSQualifiedName' && parent.right.name !== 'env'
            if (!isPlainAccess(parent, identifier) && !isOtherType) report(identifier)
          }
          if (GLOBAL_OBJECTS.has(identifier.name)) {
            const member = parent.type === 'MemberExpression' && (parent.computed ? staticText(parent.property) : parent.property.name)
            const destructured = parent.type === 'VariableDeclarator' && parent.id.type === 'ObjectPattern'
            const aliased = parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier'
            if (member === 'process' || aliased || (destructured && parent.id.properties.some((p) => p.type === 'RestElement' || (p.computed ? staticText(p.key) : (p.key.name ?? p.key.value)) === 'process'))) report(identifier)
          }
        }
      },
      ImportDeclaration: (node) => node.specifiers.some(givesEnv) && checkSource(node, node.source),
      ExportNamedDeclaration: (node) => checkSource(node, node.source),
      ExportAllDeclaration: (node) => checkSource(node, node.source),
      ImportExpression: (node) => checkSource(node, node.source),
      TSImportType: (node) => checkSource(node, node.source ?? node.argument),
      TSExternalModuleReference: (node) => checkSource(node, node.expression),
      'CallExpression[callee.name="require"]': (node) => checkSource(node, node.arguments[0]),
    }
  },
}

const importMetaEnv = {
  meta: { type: 'problem', schema: [], messages: { env: 'import.meta.env fora de web/src/config/: importe de config/env' } },
  create(context) {
    return {
      MetaProperty(node) {
        if (node.meta.name === 'import' && !isPlainAccess(node.parent, node)) context.report({ node, messageId: 'env' })
      },
    }
  },
}

const apiPath = {
  meta: { type: 'problem', schema: [], messages: { api: 'o front não carrega arquivos da API ("{{text}}")' } },
  create(context) {
    const dir = path.dirname(context.filename)
    const check = (node) => {
      const text = staticText(node)
      if (typeof text === 'string' && /^\.\.?\//.test(text) && path.resolve(dir, text).startsWith(API_DIR)) {
        context.report({ node, messageId: 'api', data: { text } })
      }
    }
    // import, export e require já são vistos pelo dependency-cruiser; aqui ficam import.meta.glob e new URL.
    return {
      'CallExpression[callee.object.type="MetaProperty"] :matches(Literal, TemplateLiteral)': check,
      'NewExpression[callee.name="URL"] > :matches(Literal, TemplateLiteral)': check,
    }
  },
}

const opaqueImport = {
  meta: { type: 'problem', schema: [], messages: { opaque: 'import que os gates não conseguem seguir: use o caminho literal' } },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'opaque' })
    const isLoader = (source) => LOADER_MODULES.has(staticText(source))
    const checkTarget = (node, target) => (typeof staticText(target) !== 'string' || isLoader(target)) && report(node)
    // node:module dá createRequire: por ele, qualquer módulo entra sem aparecer no grafo. Tipos e outros nomes não carregam nada.
    const checkNames = (node, kind, givesLoader) => {
      if (isLoader(node.source) && node[kind] !== 'type' && node.specifiers.some((s) => s[kind] !== 'type' && givesLoader(s))) report(node)
    }
    const isLoaderName = (name) => LOADER_EXPORTS.has(name.name ?? name.value)
    return {
      ImportExpression: (node) => checkTarget(node, node.source),
      'CallExpression[callee.name="require"]': (node) => checkTarget(node, node.arguments[0]),
      ImportDeclaration(node) {
        checkNames(node, 'importKind', (s) => s.type !== 'ImportSpecifier' || isLoaderName(s.imported))
        if (PROCESS_MODULES.has(staticText(node.source)) && node.importKind !== 'type' && node.specifiers.some((s) => s.importKind !== 'type' && (s.imported?.name ?? s.imported?.value) === 'getBuiltinModule')) report(node)
      },
      ExportNamedDeclaration: (node) => checkNames(node, 'exportKind', (s) => isLoaderName(s.local)),
      ExportAllDeclaration: (node) => isLoader(node.source) && node.exportKind !== 'type' && report(node),
      TSImportEqualsDeclaration: (node) => node.importKind !== 'type' && isLoader(node.moduleReference.expression) && report(node),
      // Outros acessos a `process` (apelido, desestruturação, globalThis) já são barrados pelo G5.
      'MemberExpression[object.name="process"]'(node) {
        if ((node.computed ? staticText(node.property) : node.property.name) !== 'getBuiltinModule') return
        // Guardar o método em vez de chamá-lo esconde o destino.
        checkTarget(node, node.parent.callee === node ? node.parent.arguments[0] : undefined)
      },
      'MemberExpression[object.name="module"][property.name="require"]': report,
      // `require` guardado em outra variável.
      'Program:exit'() {
        for (const { identifier } of context.sourceCode.scopeManager.globalScope.through) {
          const isDirectCall = identifier.parent.type === 'CallExpression' && identifier.parent.callee === identifier
          if (identifier.name === 'require' && !isDirectCall) report(identifier)
        }
      },
    }
  },
}

const fixedAddress = {
  meta: { type: 'problem', schema: [], messages: { fixed: 'endereço fixo "{{text}}": duas cópias colidem, leia de config/env' } },
  create(context) {
    const check = (node, text) => {
      if (typeof text === 'string' && FIXED_ADDRESS.test(text)) context.report({ node, messageId: 'fixed', data: { text: text.trim().split('\n')[0] } })
    }
    return {
      Literal: (node) => check(node, node.value),
      TemplateElement: (node) => check(node, node.value.cooked),
      JSXText: (node) => check(node, node.value),
    }
  },
}

export default {
  rules: {
    'G4-opaque-import': opaqueImport,
    'G5-import-meta-env': importMetaEnv,
    'G5-process-env': processEnv,
    'G6-opaque-import': opaqueImport,
    'G7-opaque-import': opaqueImport,
    'G8-api-path': apiPath,
    'G8-opaque-import': opaqueImport,
    'G12-fixed-address': fixedAddress,
  },
}
