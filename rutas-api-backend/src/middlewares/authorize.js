import { AppError } from '../utils/app-error.js';

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError('Debes iniciar sesión', 401));
  if (!roles.includes(req.user.role)) return next(new AppError('No tienes permisos para esta operación', 403));
  return next();
};
