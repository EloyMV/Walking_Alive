import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config/env.js';

async function listen(handler) {
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, url: 'http://127.0.0.1:' + server.address().port };
}
async function close(server) {
  const done = new Promise(resolve => server.close(resolve));
  server.closeAllConnections();
  await done;
}
async function fixture(run, overrides = {}) {
  const calls = [];
  const echo = service => async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString();
    calls.push({ service, method: req.method, url: req.url, body, headers: req.headers });
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('X-Powered-By', 'upstream');
    res.setHeader('X-Request-Id', 'upstream-id');
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/health') { res.end(JSON.stringify({ status: 'ok' })); return; }
    if (req.url.includes('empty')) { res.writeHead(204); res.end(); return; }
    if (req.url.includes('binary')) { res.setHeader('Content-Type', 'application/octet-stream'); res.end(Buffer.from([0, 1, 200, 255])); return; }
    if (req.url.startsWith('/docs') && req.url === '/docs') { res.writeHead(301, { Location: '/docs/' }); res.end(); return; }
    if (req.url.includes('status/')) {
      res.statusCode = Number(req.url.split('status/')[1]);
      res.setHeader('WWW-Authenticate', 'Bearer');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Retry-After', '15');
      res.setHeader('RateLimit', 'limit=30, remaining=0, reset=15');
    }
    res.setHeader('Set-Cookie', 'upstream=example; HttpOnly');
    res.end(JSON.stringify({ service, method: req.method, url: req.url, body, headers: req.headers }));
  };
  const api = await listen(echo('api'));
  const ai = await listen(echo('ai'));
  const config = readConfig({ API_TARGET: api.url, AI_TARGET: ai.url, ...overrides });
  const gateway = await listen(createApp({ config }));
  try { await run({ base: gateway.url, calls, api, ai, config }); }
  finally { await close(gateway.server); await close(api.server); await close(ai.server); }
}

test('La configuración valida destinos fijos y evita credenciales, rutas y bucles hacia el gateway', () => {
  const config = readConfig({});
  assert.equal(config.port, 3002);
  assert.equal(config.apiTarget, 'http://127.0.0.1:3000');
  assert.equal(config.aiTarget, 'http://127.0.0.1:3001');
  for (const env of [{ API_TARGET: 'file:///tmp/test' }, { AI_TARGET: 'https://user:secret@example.test' },
    { API_TARGET: 'http://localhost:3000/api' }, { AI_TARGET: 'http://127.0.0.1:3002' },
    { API_TIMEOUT_MS: -1 }, { CORS_ORIGINS: '*' }, { CORS_ORIGINS: 'https://example.test/path' }]) {
    assert.throws(() => readConfig(env));
  }
});

test('La API conserva métodos, JWT, cuerpos y query strings sin consumir o transformar el JSON', async () => {
  await fixture(async ({ base, calls }) => {
    for (const method of ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']) {
      const body = method === 'GET' ? undefined : '{"nombre":"Peña & senderos","isActive":false}';
      const response = await fetch(base + '/api/routes/ruta%20especial?q=r%C3%ADo&minPrice=0&sort=price_asc', {
        method, headers: { Authorization: 'Bearer session-token', 'Content-Type': 'application/json' }, body
      });
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.service, 'api');
      assert.equal(result.method, method);
      assert.equal(result.headers.authorization, 'Bearer session-token');
      assert.equal(result.url, '/api/routes/ruta%20especial?q=r%C3%ADo&minPrice=0&sort=price_asc');
      assert.equal(result.body, body || '');
      assert.equal(response.headers.get('set-cookie'), 'upstream=example; HttpOnly');
    }
    assert.equal(calls.length, 5);
    const malformed = '{invalid-json';
    const response = await fetch(base + '/api/profile/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: malformed });
    assert.equal((await response.json()).body, malformed, 'El upstream conserva la responsabilidad de validar el JSON');
  });
});

test('Los cuatro agentes utilizan /api/ai y nunca reciben JWT ni cookies del usuario', async () => {
  await fixture(async ({ base, calls }) => {
    for (const agent of ['weather', 'recommendations', 'chat', 'maps']) {
      const response = await fetch(base + '/api/ai/' + agent + '/ruta?currency=EUR', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer private-token', Cookie: 'private=cookie' }, body: '{"travelMode":"walking"}'
      });
      const body = await response.json();
      assert.equal(body.service, 'ai');
      assert.equal(body.url, '/api/' + agent + '/ruta?currency=EUR');
      assert.equal(body.headers.authorization, undefined);
      assert.equal(body.headers.cookie, undefined);
      assert.equal(response.headers.get('set-cookie'), null);
      assert.equal(body.body, '{"travelMode":"walking"}');
    }
    assert.equal(calls.every(call => call.service === 'ai'), true);
  });
});

test('Los códigos y cabeceras de autenticación, permisos, validación y límites se conservan', async () => {
  await fixture(async ({ base }) => {
    for (const code of [400, 401, 403, 404, 409, 413, 429, 500]) {
      const response = await fetch(base + '/api/status/' + code);
      assert.equal(response.status, code);
      assert.equal(response.headers.get('www-authenticate'), 'Bearer');
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('retry-after'), '15');
      assert.match(response.headers.get('ratelimit'), /remaining=0/);
    }
    const empty = await fetch(base + '/api/empty', { method: 'DELETE' });
    assert.equal(empty.status, 204);
    assert.equal(await empty.text(), '');
    const binary = await fetch(base + '/api/binary');
    assert.deepEqual([...new Uint8Array(await binary.arrayBuffer())], [0, 1, 200, 255]);
  });
});

test('El gateway gobierna CORS incluso si el upstream permite cualquier origen', async () => {
  await fixture(async ({ base, calls }) => {
    const allowed = await fetch(base + '/api/routes', { headers: { Origin: 'http://localhost:4200' } });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:4200');
    assert.equal(allowed.headers.get('access-control-allow-credentials'), null);
    const previous = calls.length;
    const denied = await fetch(base + '/api/routes', { method: 'DELETE', headers: { Origin: 'https://untrusted.test' } });
    assert.equal(denied.status, 403);
    assert.equal(calls.length, previous);
    const preflight = await fetch(base + '/api/profile/me', { method: 'OPTIONS', headers: { Origin: 'http://localhost:4200', 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization,content-type' } });
    assert.equal(preflight.status, 204);
    assert.equal(calls.length, previous);
    assert.match(preflight.headers.get('access-control-allow-methods'), /PATCH/);
    const noOrigin = await fetch(base + '/api/routes');
    assert.equal(noOrigin.headers.get('access-control-allow-origin'), null);
  });
});

test('Sobrescribe IP y trazas falsas sin revelar datos internos ni permitir un proxy abierto', async () => {
  await fixture(async ({ base, calls }) => {
    const response = await fetch(base + '/api/ai/maps/ruta', { headers: { 'X-Forwarded-For': '203.0.113.99', 'X-Real-IP': '203.0.113.99', 'X-Forwarded-Proto': 'fake', 'Forwarded': 'for=203.0.113.99', 'X-Request-Id': 'fake-id', 'Proxy-Authorization': 'private-proxy' } });
    const result = await response.json();
    assert.equal(result.headers['x-forwarded-for'], '127.0.0.1');
    assert.equal(result.headers['x-real-ip'], '127.0.0.1');
    assert.equal(result.headers['x-forwarded-proto'], 'http');
    assert.equal(result.headers.forwarded, undefined);
    assert.equal(result.headers['proxy-authorization'], undefined);
    assert.match(response.headers.get('x-request-id'), /^[a-f\d-]{36}$/);
    assert.equal(result.headers['x-request-id'], response.headers.get('x-request-id'));
    assert.equal(response.headers.get('x-powered-by'), null);
    const previous = calls.length;
    for (const path of ['/unknown?target=https://evil.test', '/apiary/routes', '/docs-other']) assert.equal((await fetch(base + path)).status, 404);
    assert.equal(calls.length, previous);
    assert.equal((await (await fetch(base + '/api/ai-extra/test')).json()).service, 'api');
  });
});

test('Swagger conserva su ruta y los controles de salud distinguen gateway y servicios', async () => {
  await fixture(async ({ base }) => {
    const docs = await fetch(base + '/docs', { redirect: 'manual' });
    assert.equal(docs.status, 301);
    assert.equal(docs.headers.get('location'), '/docs/');
    assert.equal((await (await fetch(base + '/docs/swagger-ui.css')).json()).url, '/docs/swagger-ui.css');
    assert.deepEqual(await (await fetch(base + '/health')).json(), { status: 'ok', service: 'walkingalive-api-gateway' });
    assert.deepEqual(await (await fetch(base + '/health/ready')).json(), { status: 'ok', services: { api: 'up', ai: 'up' } });
  });
});

test('Un servicio caído devuelve 502 sin filtrar destinos ni desviar IA a la API principal', async () => {
  const dead = await listen((req, res) => res.end());
  await close(dead.server);
  await fixture(async ({ base, calls }) => {
    const response = await fetch(base + '/api/ai/maps/ruta', { method: 'POST' });
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.equal(body.code, 'SERVICE_UNAVAILABLE');
    assert.equal(body.service, 'ai');
    assert.equal(JSON.stringify(body).includes('127.0.0.1'), false);
    assert.equal(calls.length, 0);
    const ready = await fetch(base + '/health/ready');
    assert.equal(ready.status, 503);
    assert.deepEqual((await ready.json()).services, { api: 'up', ai: 'down' });
    assert.equal((await fetch(base + '/api/routes')).status, 200);
  }, { AI_TARGET: dead.url });
});

test('Una respuesta lenta devuelve 504 y no reintenta escrituras', async () => {
  let hits = 0;
  const slow = await listen((req, res) => { hits++; setTimeout(() => { if (!res.destroyed) res.end('{}'); }, 250); });
  try {
    await fixture(async ({ base }) => {
      const response = await fetch(base + '/api/ai/maps/ruta', { method: 'POST', body: '{}' });
      assert.equal(response.status, 504);
      assert.equal((await response.json()).code, 'GATEWAY_TIMEOUT');
      assert.equal(hits, 1);
    }, { AI_TARGET: slow.url, AI_TIMEOUT_MS: 50 });
  } finally { await close(slow.server); }
});
