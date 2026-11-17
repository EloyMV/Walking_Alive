import { Router } from 'express';
import { z } from 'zod';
import { authController } from '../controllers/authController.js';
import { loginBody } from '../validators/userSchemas.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { authenticate } from '../middlewares/authenticate.js';

const router = Router();
// El login obtiene el primer JWT; el logout exige sesión, sin restringir el rol.
router.post('/login', validateRequest(z.object({ body: loginBody })), authController.login);
router.post('/logout', authenticate, authController.logout);
export default router;
