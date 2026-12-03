import { Router } from 'express';
import { createRecommendationController, createChatController, createMapsController } from '../controllers/assistantController.js';

export function createAssistantRoutes({ recommendations, chat, maps }) {
  const router = Router();
  router.post('/recommendations/:slug', createRecommendationController(recommendations));
  router.post('/chat/:slug', createChatController(chat));
  router.post('/maps/:slug', createMapsController(maps));
  return router;
}
