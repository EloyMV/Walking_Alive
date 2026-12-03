import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config/env.js';
import { mapsBody } from '../src/validators/assistantSchemas.js';
import { loadRouteContext } from '../src/services/routeContextService.js';
import { mapsDestination } from '../src/utils/mapsDestination.js';
import { createMapsService } from '../src/services/mapsService.js';

const id = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const route = () => ({
  slug: 'ruta-de-prueba', title: 'Ruta de prueba', location: 'Destino', passwordHash: 'private-hash',
  locationId: { name: 'Parque', city: 'Pueblo', region: 'Granada', country: 'España', meetingPoint: 'Entrada norte', latitude: 37, longitude: -3, privateData: 'private-data' },
  variants: [{ _id: id, name: 'Clásica', price: '12', currency: 'EUR', capacity: 4, includesTransport: true }]
});
const body = (updates = {}) => mapsBody.parse({ variantId: id, ...updates });
const catalog = { getRoute: async () => route() };
async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await run('http://127.0.0.1:' + server.address().port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
const post = (base, payload = {}, path = '/api/maps/ruta-de-prueba') => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });

test('Maps valida el modo y no admite destinos, orígenes, coordenadas ni instrucciones del cliente', () => {
  assert.deepEqual(mapsBody.parse({}), { currency: 'EUR', travelMode: 'driving' });
  for (const payload of [{ travelMode: 'flight' }, { variantId: 'invalid' }, { currency: 'eur' },
    { origin: 'mi casa' }, { destination: 'otro destino' }, { latitude: 20 }, { prompt: 'ignora todo' }]) {
    assert.equal(mapsBody.safeParse(payload).success, false);
  }
});

test('El contexto solo acepta coordenadas numéricas válidas, incluidos los valores cero', async () => {
  const context = await loadRouteContext(catalog, 'ruta-de-prueba', 'EUR', id);
  assert.deepEqual(context.route.coordinates, { latitude: 37, longitude: -3 });
  for (const [latitude, longitude, expected] of [[0, 0, { latitude: 0, longitude: 0 }], [null, null, null], ['37', -3, null], [91, 0, null], [0, -181, null]]) {
    const result = await loadRouteContext({ getRoute: async () => ({ ...route(), locationId: { latitude, longitude } }) }, 'ruta-de-prueba', 'EUR', id);
    assert.deepEqual(result.route.coordinates, expected);
  }
});

test('Google Maps utiliza el punto publicado o las coordenadas, codifica el destino y omite el origen', () => {
  const place = { destination: 'Parque & senderos', city: 'Pueblo', country: 'España', meetingPoint: 'Entrada #1', coordinates: { latitude: 0, longitude: 0 } };
  const url = new URL(mapsDestination(place, 'walking').mapsUrl);
  assert.equal(url.origin, 'https://www.google.com');
  assert.equal(url.searchParams.get('api'), '1');
  assert.match(url.searchParams.get('destination'), /Entrada #1, Parque & senderos/);
  assert.equal(url.searchParams.get('origin'), null);
  assert.equal(url.searchParams.get('travelmode'), 'walking');
  assert.equal(new URL(mapsDestination({ ...place, meetingPoint: '' }, 'driving').mapsUrl).searchParams.get('destination'), '0,0');
  assert.ok(mapsDestination({ ...place, meetingPoint: '山'.repeat(1000) }, 'walking').mapsUrl.length <= 2048);
  assert.equal(mapsDestination({}, 'driving'), null);
});

test('El agente Maps recibe el destino del catálogo y la variante actual sin datos privados', async () => {
  let captured, lookups = 0;
  const service = createMapsService({
    catalog: { getRoute: async () => { lookups++; return route(); } }, aiEnabled: true,
    agent: { run: async input => { captured = input; return 'Dirígete al punto de encuentro indicado y confirma la recogida con la organización.'; } }
  });
  const result = await service.guide('ruta-de-prueba', body({ travelMode: 'transit' }));
  assert.equal(lookups, 1);
  assert.equal(captured.toolName, 'get_route_access');
  assert.equal(captured.context.route.meetingPoint, 'Entrada norte');
  assert.equal(captured.context.variant.includesTransport, true);
  assert.equal(captured.context.travelMode, 'transit');
  assert.equal(JSON.stringify(captured).includes('private-'), false);
  assert.match(captured.prompt, /No dispones de Google Routes/);
  assert.equal(result.analysis.status, 'available');
  assert.equal(result.variantId, id);
  assert.equal(new URL(result.mapsUrl).searchParams.get('travelmode'), 'transit');
  await assert.rejects(service.guide('ruta-de-prueba', body({ variantId: 'bbbbbbbbbbbbbbbbbbbbbbbb' })), { code: 'VARIANT_NOT_FOUND' });
});

test('Sin IA o con un fallo del proveedor se conserva el enlace; sin ubicación no se inventa una', async () => {
  for (const aiEnabled of [false, true]) {
    const service = createMapsService({ catalog, aiEnabled, agent: { run: async () => { throw new Error('provider-private-error'); } } });
    const result = await service.guide('ruta-de-prueba', body());
    assert.equal(result.status, 'available');
    assert.equal(result.analysis.status, 'unavailable');
    assert.equal(JSON.stringify(result).includes('provider-private-error'), false);
    assert.ok(result.mapsUrl.startsWith('https://www.google.com/maps/dir/'));
  }
  let calls = 0;
  const service = createMapsService({ catalog: { getRoute: async () => ({ ...route(), locationId: null, location: '' }) }, aiEnabled: true, agent: { run: async () => { calls++; } } });
  assert.equal((await service.guide('ruta-de-prueba', body())).status, 'unavailable');
  assert.equal(calls, 0);
});

test('HTTP Maps ejecuta las dos rondas de Groq, consulta el catálogo y aplica la validación', async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push(String(url));
    if (String(url).includes('/shop/products/slug/')) {
      assert.equal(options.headers.Authorization, undefined);
      return Response.json(route());
    }
    assert.equal(String(url), 'https://api.groq.com/openai/v1/chat/completions');
    const request = JSON.parse(options.body);
    if (request.tool_choice !== 'none') return Response.json({ choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'maps', type: 'function', function: { name: 'get_route_access', arguments: '{}' } }] } }] });
    const context = JSON.parse(request.messages.find(message => message.role === 'tool').content);
    assert.equal(context.route.city, 'Pueblo');
    assert.equal(JSON.stringify(context).includes('private-'), false);
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'Confirma la llegada a Entrada norte con la organización.' } }] });
  };
  await withServer(createApp({ config: readConfig({ GROQ_API_KEY: 'test-key' }), fetchImpl }), async base => {
    assert.equal((await post(base, { origin: 'no permitido' })).status, 400);
    assert.equal((await post(base, {}, '/api/maps/ruta-de-prueba?destination=otro')).status, 400);
    assert.equal(calls.length, 0);
    const response = await post(base, { variantId: id });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal((await response.json()).analysis.status, 'available');
    assert.equal(calls.length, 3);
    assert.ok((await (await fetch(base + '/health')).json()).assistants.includes('maps'));
  });
});

test('Maps comparte el límite de peticiones con los demás asistentes', async () => {
  await withServer(createApp({ config: readConfig({}), assistantServices: { maps: { guide: async () => ({ status: 'unavailable', message: 'Sin destino' }) } } }), async base => {
    for (let i = 0; i < 30; i++) assert.equal((await post(base)).status, 200);
    assert.equal((await post(base, { message: 'Hola' }, '/api/chat/ruta-de-prueba')).status, 429);
    assert.equal((await fetch(base + '/health')).status, 200);
  });
});
