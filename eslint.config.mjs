import tseslint from 'typescript-eslint'
import balcao from './gates/eslint-rules.mjs'

const CODE = '**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'

export default tseslint.config(
  { ignores: ['**/node_modules/', 'api/dist/', 'web/dist/'] },
  {
    files: [CODE],
    extends: [tseslint.configs.recommended],
    plugins: { balcao },
    // Comentário de supressão não tem efeito e ainda vira aviso, que os gates tratam como violação.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // O Express reconhece o tratador de erro pelos quatro parâmetros, então `_next` precisa existir.
      '@typescript-eslint/no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_', caughtErrors: 'all' }],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-expect-error': true, 'ts-nocheck': true, 'ts-check': false }],
      // `declare global { namespace Express }` é a forma que o Express dá para tipar req.user.
      '@typescript-eslint/no-namespace': ['error', { allowDeclarations: true }],
      // Estas tags fazem o Knip calar um export sem uso.
      'no-warning-comments': ['error', { terms: ['@public', '@beta', '@alias', '@internal', '@lintignore'], location: 'anywhere' }],
    },
  },
  { files: ['**/*.cjs'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  { files: ['api/src/**'], ignores: ['api/src/config/**'], rules: { 'balcao/G5-process-env': 'error' } },
  { files: ['web/src/**'], ignores: ['web/src/config/**'], rules: { 'balcao/G5-import-meta-env': 'error' } },
  { files: ['web/**'], rules: { 'balcao/G8-api-path': 'error', 'balcao/G7-opaque-import': 'error', 'balcao/G8-opaque-import': 'error' } },
  // Import que o dependency-cruiser não consegue seguir conta como violação de cada regra de import que vale na pasta.
  { files: ['api/src/**'], ignores: ['api/src/integrations/**'], rules: { 'balcao/G7-opaque-import': 'error' } },
  { files: ['api/src/http/**'], rules: { 'balcao/G4-opaque-import': 'error' } },
  { files: ['api/src/services/**'], rules: { 'balcao/G6-opaque-import': 'error' } },
  { files: ['api/src/**', 'web/src/**'], rules: { 'balcao/G12-fixed-address': 'error' } },
)
