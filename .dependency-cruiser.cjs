// Regras de camada (G4, G6, G7, G8, G11) e de ciclo (G9). O nome de cada regra é o ID que aparece nos gates.
const npmPackage = (name) => `(^|node_modules/)(@types/)?${name}(/|$)`

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'G4',
      comment: 'http não importa Prisma nem repositório: receba um serviço',
      severity: 'error',
      from: { path: '^api/src/http/' },
      to: { path: ['^api/src/repositories(/|$)', npmPackage('@prisma/client'), npmPackage('\\.prisma')] },
    },
    {
      name: 'G6',
      comment: 'serviço não conhece Express, Multer nem http: receba dados simples e lance AppError',
      severity: 'error',
      from: { path: '^api/src/services/' },
      to: { path: ['^api/src/http(/|$)', npmPackage('express'), npmPackage('multer')] },
    },
    {
      name: 'G7',
      comment: 'openai só entra em api/src/integrations/',
      severity: 'error',
      from: { path: '^(api|web)/', pathNot: '^api/src/integrations/' },
      to: { path: npmPackage('openai') },
    },
    {
      name: 'G8',
      comment: 'o front não importa arquivos da API: declare o tipo em web/src/api/',
      severity: 'error',
      from: { path: '^web/' },
      // O segundo padrão pega o caminho que não resolve, que o grafo guarda como foi escrito.
      to: { path: ['^api/', '^(\\.\\./)+api/'] },
    },
    {
      name: 'G9',
      comment: 'import circular',
      severity: 'error',
      from: { path: '^(api|web)/src/' },
      to: { circular: true },
    },
    {
      name: 'G11',
      comment: '@prisma/client só entra em api/src/repositories/',
      severity: 'error',
      from: { path: '^api/src/', pathNot: '^api/src/repositories/' },
      to: { path: [npmPackage('@prisma/client'), npmPackage('\\.prisma')] },
    },
  ],
  options: {
    // Só doNotFollow: com `exclude`, os pacotes npm saem do grafo e G4, G6, G7 e G11 param de acusá-los, sem aviso.
    doNotFollow: { path: 'node_modules' },
    // Sem esta opção, import só de tipo some do grafo e G6, G8 e G9 deixam de acusá-lo.
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.mts', '.cts', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '.json'],
      exportsFields: ['exports'],
      conditionNames: ['types', 'import', 'require', 'node', 'default'],
    },
  },
}
