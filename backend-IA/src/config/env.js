import { z } from 'zod';

const httpUrl = z.string().url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));
const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().min(1).default('127.0.0.1'),
  TRUST_PROXY: z.string().trim().min(1).default('loopback'),
  CORS_ORIGINS: z.string().default('http://localhost:4200,http://127.0.0.1:4200'),
  CATALOG_API_URL: httpUrl.default('http://localhost:3000/api'),
  GROQ_API_KEY: z.string().trim().default(''),
  GROQ_MODEL: z.string().trim().min(1).default('openai/gpt-oss-20b')
});

export function readConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) throw new Error('Configuración inválida: ' + result.error.issues.map((item) => item.path.join('.')).join(', '));
  const value = result.data;
  return {
    port: value.PORT, host: value.HOST, trustProxy: value.TRUST_PROXY === 'false' ? false : value.TRUST_PROXY,
    origins: value.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
    catalogApiUrl: value.CATALOG_API_URL.replace(/\/$/, ''),
    groqApiKey: value.GROQ_API_KEY, groqModel: value.GROQ_MODEL
  };
}
