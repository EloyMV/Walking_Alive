import { ZodError } from 'zod';

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Error interno del servidor';

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'El cuerpo de la petición no es JSON válido';
  }
  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'El cuerpo de la petición es demasiado grande';
  }

  if (err instanceof ZodError) {
    statusCode = 400;
    message = err.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
  }

  // Manejo de IDs inválidos de Mongoose
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Formato de ID inválido';
  }

  // Errores de validación de Mongoose
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = 'Ya existe un registro con ese valor único';
  }

  if (statusCode >= 500) message = 'Error interno del servidor';

  res.status(statusCode).json({
    error: true,
    message
  });
};
