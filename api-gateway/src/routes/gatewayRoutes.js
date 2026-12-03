import { Router } from 'express';
import { createServiceProxy } from '../proxies/serviceProxy.js';

export function createGatewayRoutes(config) {
  const router = Router();
  // La regla específica de IA debe evaluarse antes que la API principal.
  router.use(createServiceProxy({ target: config.aiTarget, prefix: '/api/ai', rewrite: '/api', timeoutMs: config.aiTimeoutMs, publicService: true, service: 'ai' }));
  router.use(createServiceProxy({ target: config.apiTarget, prefix: '/api', timeoutMs: config.apiTimeoutMs, service: 'api' }));
  router.use(createServiceProxy({ target: config.apiTarget, prefix: '/docs', timeoutMs: config.apiTimeoutMs, service: 'api' }));
  return router;
}
