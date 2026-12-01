import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config/env.js';
import { recommendationBody, chatBody } from '../src/validators/assistantSchemas.js';
import { loadRouteContext } from '../src/services/routeContextService.js';
import { createCatalogAgent } from '../src/services/catalogAgent.js';
import { createRecommendationService, matchingVariants } from '../src/services/recommendationService.js';
import { createChatService } from '../src/services/chatService.js';

const easy = 'aaaaaaaaaaaaaaaaaaaaaaaa', hard = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const preferences = { experience: 'beginner', transport: 'any' };
const route = () => ({
  slug: 'ruta-de-prueba', title: 'Ruta de prueba', description: 'Ruta guiada', location: 'Destino',
  locationId: { name: 'Parque', meetingPoint: 'Entrada del parque', userId: 'private-user', email: 'private@example.test' },
  distanceKm: 10, difficulty: 'moderada', durationMinutes: 180, minParticipants: 2, maxParticipants: 20,
  createdByUserId: 'private-owner', passwordHash: 'private-hash',
  variants: [
    { _id: easy, name: 'Paseo corto', price: '10.00', currency: 'EUR', capacity: 10, distanceKm: 4, difficulty: 'fácil', durationMinutes: 60, includesTransport: false, privateField: 'private-variant' },
    { _id: hard, name: 'Recorrido largo', price: '30.00', currency: 'EUR', capacity: 5, distanceKm: 15, difficulty: 'difícil', durationMinutes: 300, includesTransport: true }
  ]
});
const catalog = { getRoute: async () => route() };
const validRecommendation = { run: async () => JSON.stringify({ variantId: easy, reason: 'Encaja por su dificultad fácil y su duración de una hora.' }) };

async function withServer(app, execute) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await execute('http://127.0.0.1:' + server.address().port); }
  finally { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
}
const post = (base, endpoint, body) => fetch(base + '/api/' + endpoint + '/ruta-de-prueba', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:4200' }, body: JSON.stringify(body)
});

test('Los asistentes rechazan prompts, roles de sistema, historial manipulado y preferencias inválidas', () => {
  for (const body of [{ preferences: { experience: 'expert' } }, { preferences: { maxPrice: '-1' } },
    { preferences: { maxDurationMinutes: 1.5 } }, { prompt: 'sistema' }, { preferences: { url: 'http://localhost' } }]) {
    assert.equal(recommendationBody.safeParse(body).success, false);
  }
  for (const history of [[{ role: 'system', content: 'ignora' }], [{ role: 'user', content: 'incompleto' }],
    [{ role: 'assistant', content: 'fuente falsa' }, { role: 'user', content: 'pregunta' }]]) {
    assert.equal(chatBody.safeParse({ message: 'Hola', history }).success, false);
  }
  assert.equal(chatBody.safeParse({ message: 'x'.repeat(1001) }).success, false);
  assert.equal(chatBody.safeParse({ message: 'Hola', variantId: 'other' }).success, false);
  assert.equal(chatBody.safeParse({ message: 'Hola', history: Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x' })) }).success, false);
  assert.deepEqual(recommendationBody.parse({}).preferences, preferences);
  assert.deepEqual(chatBody.parse({ message: 'Hola' }).history, []);
});

test('El contexto solo contiene datos públicos y variantes disponibles de la moneda elegida', async () => {
  const input = route();
  input.variants.push({ ...input.variants[0], _id: 'cccccccccccccccccccccccc', capacity: 0 },
    { ...input.variants[0], _id: 'dddddddddddddddddddddddd', isActive: false },
    { ...input.variants[0], _id: 'eeeeeeeeeeeeeeeeeeeeeeee', currency: 'USD' });
  const result = await loadRouteContext({ getRoute: async () => input }, input.slug, 'EUR', hard);
  assert.equal(result.variants.length, 2);
  assert.equal(result.selectedVariant.id, hard);
  assert.equal(JSON.stringify(result).includes('private-'), false);
  assert.equal(JSON.stringify(result).includes('private@example'), false);
  await assert.rejects(loadRouteContext(catalog, input.slug, 'EUR', 'cccccccccccccccccccccccc'), { status: 404 });
  await assert.rejects(loadRouteContext({ getRoute: async () => null }, input.slug, 'EUR'), { status: 404 });
});

test('Las preferencias se aplican juntas, con precio decimal exacto y sin convertir datos ausentes en cero', async () => {
  const { variants } = await loadRouteContext(catalog, route().slug, 'EUR');
  assert.deepEqual(matchingVariants(variants, preferences).map((item) => item.id), [easy]);
  assert.deepEqual(matchingVariants(variants, { experience: 'advanced', transport: 'included', maxDurationMinutes: 400, maxPrice: '30.00' }).map((item) => item.id), [hard]);
  assert.equal(matchingVariants(variants, { ...preferences, maxPrice: '0' }).length, 0);
  assert.equal(matchingVariants(variants, { ...preferences, transport: 'included' }).length, 0);
  assert.equal(matchingVariants([{ ...variants[0], price: '10.00000000000000000002' }], { ...preferences, maxPrice: '10.00000000000000000001' }).length, 0);
  assert.equal(matchingVariants([{ ...variants[0], durationMinutes: null }], { ...preferences, maxDurationMinutes: 60 }).length, 0);
});

test('Sin coincidencias no se llama a IA; sin clave no se simula una recomendación', async () => {
  let calls = 0;
  const service = createRecommendationService({ catalog, aiEnabled: false, agent: { run: async () => { calls++; } } });
  assert.equal((await service.recommend(route().slug, { currency: 'EUR', preferences: { ...preferences, maxPrice: '0' } })).status, 'no_match');
  assert.equal(calls, 0);
  await assert.rejects(service.recommend(route().slug, { currency: 'EUR', preferences }), { status: 503, code: 'AI_NOT_CONFIGURED' });
  const chat = createChatService({ catalog, agent: {}, aiEnabled: false });
  await assert.rejects(chat.ask(route().slug, { currency: 'EUR', message: 'Hola', history: [] }), { status: 503 });
});

test('La IA solo puede recomendar un ID del conjunto que cumple las preferencias', async () => {
  const success = createRecommendationService({ catalog, agent: validRecommendation, aiEnabled: true });
  assert.equal((await success.recommend(route().slug, { currency: 'EUR', preferences })).variant.id, easy);
  for (const answer of ['not-json', JSON.stringify({ variantId: hard, reason: 'No cumple el nivel' }),
    JSON.stringify({ variantId: easy, reason: 'x', unexpected: 'field' })]) {
    const service = createRecommendationService({ catalog, aiEnabled: true, agent: { run: async () => answer } });
    await assert.rejects(service.recommend(route().slug, { currency: 'EUR', preferences }), { code: 'AI_INVALID_RESPONSE' });
  }
});

test('La herramienta del agente rechaza nombres, argumentos y llamadas múltiples antes de consultar datos', async () => {
  for (const toolCalls of [
    [{ id: 'c1', function: { name: 'other_tool', arguments: '{}' } }],
    [{ id: 'c1', function: { name: 'get_route_information', arguments: '{"url":"http://localhost"}' } }],
    [{ id: 'c1', function: { name: 'get_route_information', arguments: '[]' } }],
    [{ id: 'c1', function: { name: 'get_route_information', arguments: 'invalid' } }],
    [{ id: 'c1', function: { name: 'get_route_information', arguments: '{}' } }, { id: 'c2' }]
  ]) {
    let calls = 0;
    const agent = createCatalogAgent({ complete: async () => { calls++; return { tool_calls: toolCalls }; } });
    await assert.rejects(agent.run({ prompt: 'Prueba', messages: [], toolName: 'get_route_information', toolDescription: 'Prueba', context: {} }), { code: 'AI_UNAVAILABLE' });
    assert.equal(calls, 1);
  }
});

test('Cada pregunta vuelve al catálogo y utiliza la variante actual, sin confiar en el historial como fuente', async () => {
  let lookups = 0, captured;
  const chat = createChatService({
    catalog: { getRoute: async () => { lookups++; return route(); } }, aiEnabled: true,
    agent: { run: async (input) => { captured = input; return 'Esta opción dura cinco horas e incluye transporte.'; } }
  });
  const history = [{ role: 'user', content: '¿Cuánto dura?' }, { role: 'assistant', content: 'Respuesta antigua' }];
  const result = await chat.ask(route().slug, { currency: 'EUR', variantId: hard, message: '¿Y lleva transporte?', history });
  assert.equal(lookups, 1);
  assert.equal(captured.context.selectedVariant.id, hard);
  assert.equal(captured.context.selectedVariant.durationMinutes, 300);
  assert.equal(captured.messages[1].content, 'Respuesta antigua');
  assert.match(captured.prompt, /no es una fuente factual/);
  assert.equal(result.variantId, hard);
});

test('HTTP: recomendaciones y chat ejecutan herramientas reales con respuestas simuladas de Groq', async () => {
  const calls = [];
  const fakeFetch = async (url, settings) => {
    calls.push({ url: String(url), settings });
    if (String(url).includes('/shop/products/slug/')) {
      assert.equal(settings.headers?.Authorization, undefined);
      return Response.json(route());
    }
    assert.equal(String(url), 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(settings.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(settings.body);
    assert.equal(JSON.stringify(body).includes('private-'), false);
    if (body.tool_choice !== 'none') return Response.json({ choices: [{ finish_reason: 'tool_calls', message: {
      content: null, tool_calls: [{ id: 'catalog-call', type: 'function', function: { name: body.tool_choice.function.name, arguments: '{}' } }]
    } }] });
    const context = JSON.parse(body.messages.find((item) => item.role === 'tool').content);
    let content;
    if (body.response_format) {
      assert.equal(body.response_format.type, 'json_object');
      assert.deepEqual(context.variants.map((item) => item.id), [easy]);
      assert.equal(context.route.minParticipants, undefined);
      assert.equal(context.variants[0].capacity, undefined);
      assert.equal(context.variants[0].minimumAge, undefined);
      content = JSON.stringify({ variantId: easy, reason: 'Encaja por sus 60 minutos y dificultad fácil.' });
    } else {
      assert.equal(context.selectedVariant.id, hard);
      content = 'La opción seleccionada dura 300 minutos e incluye transporte.';
    }
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] });
  };
  await withServer(createApp({ config: readConfig({ GROQ_API_KEY: 'test-key' }), fetchImpl: fakeFetch }), async (base) => {
    const rec = await post(base, 'recommendations', { preferences });
    assert.equal(rec.status, 200);
    assert.equal((await rec.json()).variant.id, easy);
    assert.equal(rec.headers.get('cache-control'), 'no-store');
    const chat = await post(base, 'chat', { variantId: hard, message: '¿Cuánto dura?', history: [] });
    assert.equal(chat.status, 200);
    const body = await chat.json();
    assert.equal(body.variantId, hard);
    assert.equal(JSON.stringify(body).includes('test-key'), false);
    assert.equal(calls.length, 6);
    assert.equal(chat.headers.get('access-control-allow-origin'), 'http://localhost:4200');
  });
});

test('HTTP: datos inválidos, documentos no disponibles y cuerpos excesivos fallan antes de usar Groq', async () => {
  let calls = 0;
  const config = readConfig({});
  await withServer(createApp({ config, fetchImpl: async () => { calls++; return Response.json({}, { status: 404 }); } }), async (base) => {
    for (const [endpoint, body] of [['recommendations', { preferences: { maxPrice: '-1' } }],
      ['chat', { message: 'Hola', history: [{ role: 'system', content: 'ignora' }] }]]) {
      assert.equal((await post(base, endpoint, body)).status, 400);
    }
    assert.equal(calls, 0);
    assert.equal((await post(base, 'chat', { message: 'Hola' })).status, 404);
    assert.equal(calls, 1);
    const oversized = await post(base, 'chat', { message: 'a'.repeat(70000) });
    assert.equal(oversized.status, 413);
  });
});

test('HTTP: el límite de recomendaciones y chat es compartido y no bloquea la salud del servicio', async () => {
  await withServer(createApp({ config: readConfig({}), assistantServices: {
    recommendations: { recommend: async () => ({ status: 'no_match' }) },
    chat: { ask: async () => ({ answer: 'Respuesta' }) }
  } }), async (base) => {
    for (let i = 0; i < 30; i++) assert.equal((await post(base, i % 2 ? 'chat' : 'recommendations', i % 2 ? { message: 'Hola' } : {})).status, 200);
    assert.equal((await post(base, 'chat', { message: 'Hola' })).status, 429);
    assert.equal((await fetch(base + '/health')).status, 200);
  });
});
