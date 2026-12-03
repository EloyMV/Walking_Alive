export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = error.status === 403 ? 403 : 500;
  res.status(status).json({
    code: status === 403 ? 'ORIGIN_NOT_ALLOWED' : 'GATEWAY_ERROR',
    message: status === 403 ? 'Este origen no está autorizado.' : 'No se pudo completar la petición.',
    requestId: req.requestId
  });
}
