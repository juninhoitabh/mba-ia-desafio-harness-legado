import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    // Porta desta cópia, gravada em web/.env por `npm run up`.
    port: Number(loadEnv(mode, '.', 'WEB_').WEB_PORT),
    strictPort: true,
  },
}))
