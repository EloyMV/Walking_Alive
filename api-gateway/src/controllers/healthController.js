export function createHealthController({ config, fetchImpl = fetch }) {
  return {
    live(req, res) { res.set('Cache-Control', 'no-store').json({ status: 'ok', service: 'walkingalive-api-gateway' }); },
    async ready(req, res) {
      const entries = await Promise.all([['api', config.apiTarget], ['ai', config.aiTarget]].map(async ([name, target]) => {
        try {
          const response = await fetchImpl(target + '/health', { signal: AbortSignal.timeout(config.healthTimeoutMs), redirect: 'error' });
          const body = await response.json();
          return [name, response.ok && body.status === 'ok' ? 'up' : 'down'];
        } catch { return [name, 'down']; }
      }));
      const services = Object.fromEntries(entries);
      const ready = entries.every(([, status]) => status === 'up');
      res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'degraded', services });
    }
  };
}
