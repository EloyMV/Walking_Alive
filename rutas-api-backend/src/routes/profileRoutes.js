import { Router } from 'express';
import { z } from 'zod';
import { profileController } from '../controllers/profileController.js';
import { profileBody } from '../validators/userSchemas.js';
import { authenticate } from '../middlewares/authenticate.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = Router();
router.use(authenticate, (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.get('/me', profileController.getMe);
router.patch('/me', validateRequest(z.object({ body: profileBody })), profileController.updateMe);
export default router;
