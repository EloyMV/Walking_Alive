import { z } from 'zod';

const origin = z.string().url().refine(value => {
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/';
}, 'Debe ser un origen HTTP/HTTPS sin rutas ni credenciales');
const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3002),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  CORS_ORIGINS: z.string().default('http://localhost:4200,http://127.0.0.1:4200'),
  API_TARGET: origin.default('http://127.0.0.1:3000'),
  AI_TARGET: origin.default('http://127.0.0.1:3001'),
  API_TIMEOUT_MS: z.coerce.number().int().min(50).max(120000).default(15000),
  AI_TIMEOUT_MS: z.coerce.number().int().min(50).max(120000).default(45000),
  HEALTH_TIMEOUT_MS: z.coerce.number().int().min(50).max(10000).default(2000)
});
export function readConfig(env = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) throw new Error('Configuración del gateway inválida: ' + parsed.error.issues.map(issue => issue.path.join('.')).join(', '));
  const value = parsed.data;
  const origins = value.CORS_ORIGINS.split(',').map(item => item.trim()).filter(Boolean);
  if (!origins.length || origins.some(item => !origin.safeParse(item).success || new URL(item).origin !== item)) {
    throw new Error('CORS_ORIGINS debe contener orígenes HTTP/HTTPS completos, separados por comas.');
  }
  const targets = [value.API_TARGET, value.AI_TARGET].map(item => new URL(item));
  for (const target of targets) {
    if ([value.HOST, 'localhost', '127.0.0.1', '[::1]'].includes(target.hostname) && Number(target.port || (target.protocol === 'https:' ? 443 : 80)) === value.PORT) {
      throw new Error('Un destino del gateway no puede apuntar a su propio puerto.');
    }
  }
  return {
    port: value.PORT, host: value.HOST, origins,
    apiTarget: targets[0].origin, aiTarget: targets[1].origin,
    apiTimeoutMs: value.API_TIMEOUT_MS, aiTimeoutMs: value.AI_TIMEOUT_MS, healthTimeoutMs: value.HEALTH_TIMEOUT_MS
  };
}
