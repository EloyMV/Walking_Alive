import { profileService } from '../services/profileService.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { canAuthenticate, resolveUserRole } from '../utils/user.js';
import { AppError } from '../utils/app-error.js';

export const authenticate = async (req, res, next) => {
  try {
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || '');
    if (!match) throw new AppError('Debes iniciar sesión', 401);
    const payload = verifyAccessToken(match[1]);
    const profile = await profileService.getOwnProfile(payload.userId);
    if (!canAuthenticate(profile)) throw new AppError('Sesión no válida', 401);
    // Los permisos siempre reflejan el rol actual en la base de datos.
    req.user = { userId: String(profile._id), role: resolveUserRole(profile) };
    // Disponible en todos los controladores posteriores a authenticate, sin contraseñas.
    req.profile = profile;
    return next();
  } catch (error) {
    if (error.statusCode === 404) error = new AppError('Sesión no válida', 401);
    if (error.statusCode === 401) res.set('WWW-Authenticate', 'Bearer');
    return next(error);
  }
};
