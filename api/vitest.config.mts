import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // `it.only` esquecido calaria os outros testes do arquivo.
    allowOnly: false,
    // Os testes unitários rodam sem .env e sem banco; estes valores só satisfazem config/env.
    env: {
      DATABASE_URL: 'postgresql://sem-banco',
      PORT: '0',
      WEB_ORIGIN: 'http://web.test',
      UPLOAD_DIR: 'nao-usado',
      AI_MODE: 'fake',
    },
  },
})
