import { createProxyMiddleware } from 'http-proxy-middleware';

export function createServiceProxy({ target, prefix, rewrite, timeoutMs, publicService = false, service }) {
  return createProxyMiddleware({
    target, changeOrigin: true,
    pathFilter: pathname => pathname === prefix || pathname.startsWith(prefix + '/'),
    ...(rewrite ? { pathRewrite: path => path.replace(prefix, rewrite) } : {}),
    proxyTimeout: timeoutMs,
    timeout: timeoutMs + 5000,
    on: {
      proxyReq(proxyReq, req) {
        proxyReq.setHeader('X-Request-Id', req.requestId);
        proxyReq.setHeader('X-Forwarded-For', req.clientAddress);
        proxyReq.setHeader('X-Real-IP', req.clientAddress);
        proxyReq.setHeader('X-Forwarded-Proto', req.socket.encrypted ? 'https' : 'http');
        proxyReq.setHeader('X-Forwarded-Host', req.gatewayHost);
        proxyReq.removeHeader('Forwarded');
        proxyReq.removeHeader('Proxy-Authorization');
        if (publicService) {
          proxyReq.removeHeader('Authorization');
          proxyReq.removeHeader('Cookie');
        }
        proxyReq.on('timeout', () => { req.gatewayTimedOut = true; });
      },
      proxyRes(proxyRes, req) {
        // Solo el gateway decide los orígenes permitidos, aunque el upstream permita '*'.
        for (const header of Object.keys(proxyRes.headers)) {
          if (header.startsWith('access-control-') || header === 'x-powered-by') delete proxyRes.headers[header];
        }
        if (publicService) delete proxyRes.headers['set-cookie'];
        proxyRes.headers['x-request-id'] = req.requestId;
      },
      error(error, req, res) {
        if (res.destroyed) return;
        if (res.headersSent) { res.destroy(); return; }
        const timedOut = req.gatewayTimedOut || ['ETIMEDOUT', 'ESOCKETTIMEDOUT'].includes(error.code);
        res.status(timedOut ? 504 : 502).json({
          code: timedOut ? 'GATEWAY_TIMEOUT' : 'SERVICE_UNAVAILABLE',
          message: timedOut ? 'El servicio ha tardado demasiado en responder. Inténtalo de nuevo.' : 'El servicio no está disponible temporalmente.',
          service, requestId: req.requestId
        });
      }
    }
  });
}
