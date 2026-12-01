import { Router } from 'express';
import { createWeatherController } from '../controllers/weatherController.js';

export function createWeatherRoutes(service) {
  const router = Router();
  router.post('/:slug', createWeatherController(service));
  return router;
}
