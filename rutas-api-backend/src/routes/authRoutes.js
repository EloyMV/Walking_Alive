import { Router } from 'express';
import { z } from 'zod';
import { authController } from '../controllers/authController.js';
import { loginBody } from '../validators/userSchemas.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = Router();
router.post('/login', validateRequest(z.object({ body: loginBody })), authController.login);
export default router;
