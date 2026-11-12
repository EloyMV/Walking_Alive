import { authService } from '../services/authService.js';

export const authController = {
  async login(req, res, next) {
    try {
      res.set('Cache-Control', 'no-store');
      return res.json(await authService.login(req.body));
    } catch (error) {
      return next(error);
    }
  }
};
