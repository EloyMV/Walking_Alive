import { Router } from 'express';
import { createRecommendationController, createChatController } from '../controllers/assistantController.js';

export function createAssistantRoutes({ recommendations, chat }) {
  const router = Router();
  router.post('/recommendations/:slug', createRecommendationController(recommendations));
  router.post('/chat/:slug', createChatController(chat));
  return router;
}
