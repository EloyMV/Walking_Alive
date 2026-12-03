import { randomUUID } from 'node:crypto';

export function requestContext(req, res, next) {
  // El identificador y la IP proceden del gateway, no de cabeceras enviadas por el cliente.
  req.requestId = randomUUID();
  req.clientAddress = req.socket.remoteAddress || '';
  req.gatewayHost = req.headers.host || '';
  res.setHeader('X-Request-Id', req.requestId);
  next();
}
