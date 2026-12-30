// Regras locais do ESLint: G5 (ambiente só em config/), G8 (caminho da API fora de um import) e G12 (sem endereço fixo).
import path from 'node:path'

const API_DIR = path.resolve(import.meta.dirname, '../api') + path.sep
const PROCESS_MODULES = new Set(['process', 'node:process'])
const GLOBAL_OBJECTS = new Set(['globalThis', 'global'])
const FIXED_ADDRESS = /(^|:\/\/|@)(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)|^\/tmp(\/|$)/i

const isPlainAccess = (node, object) => node?.type === 'MemberExpression' && node.object === object && !node.computed && node.property.name !== 'env'

const processEnv = {
  meta: { type: 'problem', schema: [], messages: { env: 'variável de ambiente fora de api/src/config/: importe `env` de config/env' } },
  create(context) {
    const report = (node) => context.report({ node, messageId: 'env' })
    const checkSource = (node, source) => {
      const name = source?.type === 'TSLiteralType' ? source.literal.value : (source?.value ?? source?.quasis?.[0].value.cooked)
      if (PROCESS_MODULES.has(name)) report(node)
    }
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
            const member = parent.type === 'MemberExpression' && (parent.computed ? parent.property.value : parent.property.name)
            const destructured = parent.type === 'VariableDeclarator' && parent.id.type === 'ObjectPattern'
            const aliased = parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier'
            if (member === 'process' || aliased || (destructured && parent.id.properties.some((p) => p.key?.name === 'process'))) report(identifier)
          }
        }
      },
      ImportDeclaration: (node) => checkSource(node, node.source),
      ExportNamedDeclaration: (node) => checkSource(node, node.source),
      ExportAllDeclaration: (node) => checkSource(node, node.source),
      ImportExpression: (node) => checkSource(node, node.source),
      TSImportType: (node) => checkSource(node, node.source ?? node.argument),
      TSExternalModuleReference: (node) => checkSource(node, node.expression),
      CallExpression: (node) => node.arguments[0] && checkSource(node, node.arguments[0]),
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
    return {
      // import, export e require já são vistos pelo dependency-cruiser; aqui ficam import.meta.glob e new URL.
      ':matches(CallExpression, NewExpression) Literal'(node) {
        if (typeof node.value !== 'string' || !/^\.\.?\//.test(node.value)) return
        if (node.parent.type === 'ImportExpression' || node.parent.callee?.name === 'require') return
        if (path.resolve(dir, node.value).startsWith(API_DIR)) context.report({ node, messageId: 'api', data: { text: node.value } })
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

export default { rules: { 'G5-process-env': processEnv, 'G5-import-meta-env': importMetaEnv, 'G8-api-path': apiPath, 'G12-fixed-address': fixedAddress } }
