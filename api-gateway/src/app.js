import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { readConfig } from './config/env.js';
import { createGatewayRoutes } from './routes/gatewayRoutes.js';
import { createHealthController } from './controllers/healthController.js';
import { requestContext } from './middlewares/requestContext.js';
import { errorHandler } from './middlewares/errorHandler.js';

export function createApp({ config = readConfig(), fetchImpl = fetch } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestContext);
  app.use(helmet());
  app.use(cors({
    origin(origin, done) {
      if (!origin || config.origins.includes(origin)) return done(null, origin || false);
      const error = new Error('Origen no autorizado');
      error.status = 403;
      done(error);
    },
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    exposedHeaders: ['X-Request-Id', 'RateLimit', 'RateLimit-Policy', 'Retry-After'], maxAge: 600
  }));
  const health = createHealthController({ config, fetchImpl });
  app.get('/health', health.live);
  app.get('/health/ready', health.ready);
  // No se consume el body: el proxy transmite el stream original, también en PATCH y DELETE.
  app.use(createGatewayRoutes(config));
  app.use((req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Ruta no encontrada.', requestId: req.requestId }));
  app.use(errorHandler);
  return app;
}
