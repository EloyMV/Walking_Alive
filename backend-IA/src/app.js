import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { readConfig } from './config/env.js';
import { createCatalogRepository } from './repositories/catalogRepository.js';
import { createWeatherRepository } from './repositories/weatherRepository.js';
import { createGroqRepository } from './repositories/groqRepository.js';
import { createWeatherAgent } from './services/weatherAgent.js';
import { createWeatherService } from './services/weatherService.js';
import { createWeatherRoutes } from './routes/weatherRoutes.js';
import { createCatalogAgent } from './services/catalogAgent.js';
import { createRecommendationService } from './services/recommendationService.js';
import { createChatService } from './services/chatService.js';
import { createMapsService } from './services/mapsService.js';
import { createAssistantRoutes } from './routes/assistantRoutes.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { AppError } from './utils/appError.js';

const limiter = (limit) => rateLimit({
  windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { code: 'RATE_LIMIT', message: 'Has realizado muchas consultas. Espera unos minutos antes de volver a intentarlo.' }
});
export function createApp({ config = readConfig(), fetchImpl = fetch, service, assistantServices, now } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy ?? 'loopback');
  app.use(helmet());
  app.use(cors({ origin: config.origins, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type'] }));
  app.use(express.json({ limit: '64kb' }));
  app.get('/health', (req, res) => res.json({
    status: 'ok', service: 'walkingalive-ai', aiConfigured: Boolean(config.groqApiKey),
    assistants: ['weather', 'recommendations', 'chat', 'maps']
  }));
  const catalog = createCatalogRepository(config, fetchImpl);
  const groq = createGroqRepository(config, fetchImpl);
  const aiEnabled = Boolean(config.groqApiKey);
  const weatherService = service || createWeatherService({
    catalog, weather: createWeatherRepository(fetchImpl),
    agent: createWeatherAgent(groq), aiEnabled, now
  });
  const agent = createCatalogAgent(groq);
  const assistants = {
    recommendations: createRecommendationService({ catalog, agent, aiEnabled }),
    chat: createChatService({ catalog, agent, aiEnabled }),
    maps: createMapsService({ catalog, agent, aiEnabled }),
    ...assistantServices
  };
  app.use('/api/weather', limiter(20), createWeatherRoutes(weatherService));
  app.use('/api', limiter(30), createAssistantRoutes(assistants));
  app.use((req, res, next) => next(new AppError('Recurso no encontrado.', 404, 'NOT_FOUND')));
  app.use(errorHandler);
  return app;
}
