import { z } from 'zod'

const withDefault = (fallback: string) =>
  z
    .string()
    .optional()
    .transform((value) => value || fallback)

// Endereço não tem valor padrão: um padrão fixo faria esta cópia usar, sem aviso, o que é de outra.
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.string().min(1),
  WEB_ORIGIN: z.string().min(1),
  UPLOAD_DIR: z.string().min(1),
  JWT_SECRET: withDefault('dev-secret'),
  AI_MODE: withDefault('fake'),
  OPENAI_API_KEY: z.string().optional(),
  TRIAGE_INTERVAL_MS: withDefault('2000').transform(Number),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export const env = schema.parse(process.env)
