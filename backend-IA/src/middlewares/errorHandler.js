import { ZodError } from 'zod';
import { AppError } from '../utils/appError.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError) return res.status(400).json({
    code: 'VALIDATION_ERROR', message: 'Datos de consulta inválidos.',
    details: error.issues.map(({ path, message }) => ({ field: path.join('.'), message }))
  });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ code: 'INVALID_JSON', message: 'El cuerpo de la consulta no es JSON válido.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ code: 'BODY_TOO_LARGE', message: 'La consulta es demasiado grande.' });
  if (error instanceof AppError) return res.status(error.status).json({ code: error.code, message: error.message });
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'No se pudo completar la consulta del asistente.' });
}
