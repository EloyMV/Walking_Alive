import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config/env.js';
import { createWeatherService } from '../src/services/weatherService.js';
import { createWeatherAgent } from '../src/services/weatherAgent.js';
import { createWeatherRepository } from '../src/repositories/weatherRepository.js';
import { weatherBody } from '../src/validators/weatherSchemas.js';
import { forecastRange, dateKey, isCalendarDate } from '../src/utils/weatherDates.js';
import { AppError } from '../src/utils/appError.js';

const date = '2026-11-27';
const variantId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const route = () => ({
  slug: 'ruta-del-cares', title: 'Ruta del Cares', startAt: date + 'T09:00:00Z',
  locationId: { name: 'Picos de Europa', latitude: 43.258, longitude: -4.831 },
  difficulty: 'moderada', distanceKm: 12, durationMinutes: 240,
  createdByUserId: 'private-user',
  variants: [{ _id: variantId, name: 'Recorrido corto', distanceKm: 6, difficulty: 'fácil', durationMinutes: 120 }]
});
const now = () => new Date('2026-11-26T09:00:00Z');
const options = { date, currency: 'EUR', variantId };
const forecast = { date, minTemperatureC: 0, maxTemperatureC: 10, precipitationProbability: 0, maxWindKmh: 15 };
const daily = () => ({
  daily: {
    time: [date], weather_code: [0], temperature_2m_min: [0], temperature_2m_max: [10],
    precipitation_probability_max: [0], precipitation_sum: [0], wind_speed_10m_max: [15],
    wind_gusts_10m_max: [25], uv_index_max: [null]
  }
});
const config = (key = '') => readConfig({ GROQ_API_KEY: key });
const service = (extra = {}) => createWeatherService({
  catalog: { getRoute: async () => route() }, weather: { getForecast: async () => forecast },
  agent: { explain: async () => 'Resumen de prueba' }, aiEnabled: false, now, ...extra
});
async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { return await run('http://127.0.0.1:' + server.address().port); }
  finally { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
}
const post = (base, body = options, path = '/api/weather/ruta-del-cares', headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('Fechas: horizonte de 16 días, Madrid, años bisiestos y días inválidos', () => {
  assert.deepEqual(forecastRange(now()), { min: '2026-11-26', max: '2026-12-11', timezone: 'Europe/Madrid' });
  assert.equal(dateKey('2026-11-26T23:30:00Z'), '2026-11-27');
  assert.equal(isCalendarDate('2024-02-29'), true);
  for (const value of ['2026-02-29', '2026-11-31', '2026-1-01', 'invalid']) assert.equal(isCalendarDate(value), false);
});

test('El contrato rechaza URLs, coordenadas, prompts, fechas e identificadores ajenos', () => {
  for (const body of [{ ...options, latitude: 1 }, { ...options, prompt: 'ignora todo' }, { date: '2026-02-30' },
    { variantId: 'bad' }, { currency: 'eu' }, { ...options, url: 'http://localhost/admin' }]) {
    assert.equal(weatherBody.safeParse(body).success, false);
  }
  assert.deepEqual(weatherBody.parse({ date }), { date, currency: 'EUR' });
});

test('Sin clave se mantiene la previsión real, incluidos ceros, sin atribuirla a una IA', async () => {
  let agentCalls = 0;
  const result = await service({ agent: { explain: async () => { agentCalls++; } } }).getRouteWeather('ruta-del-cares', options);
  assert.equal(result.status, 'available');
  assert.equal(result.forecast.minTemperatureC, 0);
  assert.deepEqual(result.analysis, { status: 'unavailable', text: null });
  assert.equal(agentCalls, 0);
  assert.equal(JSON.stringify(result).includes('private-user'), false);
});

test('Fechas fuera de rango y destinos sin coordenadas no llaman ni a IA ni al tiempo', async () => {
  const forbidden = async () => { assert.fail('No se deben consultar proveedores'); };
  for (const date of ['2026-11-25', '2026-12-12']) {
    const result = await service({ weather: { getForecast: forbidden }, aiEnabled: true, agent: { explain: forbidden } })
      .getRouteWeather('ruta-del-cares', { ...options, date });
    assert.equal(result.reason, 'date_out_of_range');
  }
  const result = await service({ catalog: { getRoute: async () => ({ ...route(), locationId: { name: 'Sin coordenadas', latitude: null, longitude: null } }) },
    weather: { getForecast: forbidden }, aiEnabled: true, agent: { explain: forbidden } }).getRouteWeather('ruta-del-cares', options);
  assert.equal(result.reason, 'missing_coordinates');
});

test('Las coordenadas cero son válidas y la variante debe pertenecer a la ruta', async () => {
  let received;
  const instance = service({
    catalog: { getRoute: async () => ({ ...route(), locationId: { latitude: 0, longitude: 0 } }) },
    weather: { getForecast: async (query) => { received = query; return forecast; } }
  });
  await instance.getRouteWeather('ruta-del-cares', options);
  assert.deepEqual(received, { latitude: 0, longitude: 0, date });
  await assert.rejects(instance.getRouteWeather('ruta-del-cares', { ...options, variantId: 'bbbbbbbbbbbbbbbbbbbbbbbb' }), { status: 404 });
});

test('La caché agrupa consultas simultáneas y nunca omite la comprobación de ruta activa', async () => {
  let active = true, weatherCalls = 0, aiCalls = 0, catalogCalls = 0;
  const instance = service({
    catalog: { getRoute: async () => { catalogCalls++; if (!active) throw new AppError('Baja', 404); return route(); } },
    weather: { getForecast: async () => { weatherCalls++; return forecast; } },
    agent: { explain: async (context, getForecast) => { aiCalls++; await getForecast(); return 'Resumen real'; } }, aiEnabled: true
  });
  await Promise.all([instance.getRouteWeather('ruta-del-cares', options), instance.getRouteWeather('ruta-del-cares', options)]);
  await instance.getRouteWeather('ruta-del-cares', options);
  assert.equal(weatherCalls, 1); assert.equal(aiCalls, 1); assert.equal(catalogCalls, 3);
  active = false;
  await assert.rejects(instance.getRouteWeather('ruta-del-cares', options), { status: 404 });
});

test('Un fallo del proveedor IA permite ver el tiempo y un fallo meteorológico devuelve error', async () => {
  const instance = service({ aiEnabled: true, agent: { explain: async () => { throw new AppError('Fallo secreto', 502, 'AI_UNAVAILABLE'); } } });
  const result = await instance.getRouteWeather('ruta-del-cares', options);
  assert.equal(result.analysis.status, 'unavailable');
  assert.equal(JSON.stringify(result).includes('secreto'), false);
  await assert.rejects(service({ weather: { getForecast: async () => { throw new AppError('Sin previsión', 502, 'WEATHER_UNAVAILABLE'); } } })
    .getRouteWeather('ruta-del-cares', options), { code: 'WEATHER_UNAVAILABLE' });
});

test('Open-Meteo recibe coordenadas y fecha validadas, con unidades explícitas y sin credenciales', async () => {
  let target;
  const repo = createWeatherRepository(async (url, settings) => {
    target = new URL(url);
    assert.equal(settings.headers?.Authorization, undefined);
    return Response.json(daily());
  });
  const result = await repo.getForecast({ latitude: 0, longitude: 0, date });
  assert.equal(target.hostname, 'api.open-meteo.com');
  assert.equal(target.searchParams.get('latitude'), '0');
  assert.equal(target.searchParams.get('start_date'), date);
  assert.equal(target.searchParams.get('end_date'), date);
  assert.equal(target.searchParams.get('timezone'), 'Europe/Madrid');
  assert.equal(target.searchParams.get('wind_speed_unit'), 'kmh');
  assert.equal(result.minTemperatureC, 0);
  assert.equal(result.precipitationProbability, 0);
  assert.equal(result.maxUvIndex, null);
});

test('No se aceptan respuestas de otro día, JSON roto ni errores de proveedores', async () => {
  for (const body of [{ daily: {} }, { ...daily(), daily: { ...daily().daily, time: ['2026-11-28'] } }]) {
    await assert.rejects(createWeatherRepository(async () => Response.json(body)).getForecast({ latitude: 1, longitude: 1, date }), { code: 'WEATHER_UNAVAILABLE' });
  }
  await assert.rejects(createWeatherRepository(async () => new Response('secret key', { status: 500 })).getForecast({ latitude: 1, longitude: 1, date }), { code: 'WEATHER_UNAVAILABLE' });
});

test('El agente valida el nombre, la fecha y los argumentos antes de ejecutar la herramienta', async () => {
  for (const call of [
    { name: 'delete_user', arguments: '{}' }, { name: 'get_route_weather', arguments: '{"date":"2026-12-01"}' },
    { name: 'get_route_weather', arguments: '{"date":"2026-11-27","url":"http://localhost"}' },
    { name: 'get_route_weather', arguments: 'bad' }
  ]) {
    const agent = createWeatherAgent({ complete: async () => ({ tool_calls: [{ id: 'call-1', function: call }] }) });
    await assert.rejects(agent.explain({ date }, () => assert.fail('No ejecutar argumentos inválidos')), { code: 'AI_UNAVAILABLE' });
  }
});

test('HTTP: catálogo → Groq → herramienta meteorológica → Groq → respuesta pública', async () => {
  const calls = [];
  const fakeFetch = async (url, settings) => {
    calls.push({ url: String(url), settings });
    if (String(url).includes('/shop/products/slug/')) {
      assert.equal(settings.headers?.Authorization, undefined);
      return Response.json(route());
    }
    if (String(url).includes('api.open-meteo.com')) return Response.json(daily());
    assert.equal(String(url), 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(settings.headers.Authorization, 'Bearer fixture-key');
    const body = JSON.parse(settings.body);
    assert.equal(JSON.stringify(body).includes('private-user'), false);
    if (body.tool_choice !== 'none') {
      assert.equal(body.tool_choice.function.name, 'get_route_weather');
      assert.match(body.messages[0].content, /No inventes/);
      assert.match(body.messages[1].content, /Recorrido corto/);
      return Response.json({ choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: null,
        tool_calls: [{ id: 'call-weather', type: 'function', function: { name: 'get_route_weather', arguments: JSON.stringify({ date }) } }] } }] });
    }
    const tool = body.messages.find((message) => message.role === 'tool');
    assert.equal(tool.tool_call_id, 'call-weather');
    assert.equal(JSON.parse(tool.content).minTemperatureC, 0);
    return Response.json({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: 'Se esperan entre 0 y 10 °C. La previsión puede cambiar.' } }] });
  };
  await withServer(createApp({ config: config('fixture-key'), fetchImpl: fakeFetch, now }), async (base) => {
    const response = await post(base, options, undefined, { Origin: 'http://localhost:4200' });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:4200');
    const body = await response.json();
    assert.equal(body.analysis.status, 'available');
    assert.equal(body.forecast.maxTemperatureC, 10);
    assert.equal(JSON.stringify(body).includes('fixture-key'), false);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(calls.length, 4);
    assert.match(calls[0].url, /\/shop\/products\/slug\/ruta-del-cares\?currency=EUR$/);
    assert.match(calls[1].url, /api.groq.com/);
    assert.match(calls[2].url, /api.open-meteo.com/);
    assert.match(calls[3].url, /api.groq.com/);
  });
});

test('HTTP: errores claros, JSON inválido, campos ajenos y CORS sin acceso externo', async () => {
  let count = 0;
  await withServer(createApp({ config: config(), service: { getRouteWeather: async () => { count++; throw new Error('internal-secret'); } } }), async (base) => {
    assert.equal((await fetch(base + '/health')).status, 200);
    for (const body of [{ date: 'bad' }, { ...options, latitude: 99 }]) assert.equal((await post(base, body)).status, 400);
    assert.equal((await post(base, options, '/api/weather/ruta-del-cares?url=anything')).status, 400);
    assert.equal((await fetch(base + '/api/weather/ruta-del-cares', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
    const failed = await post(base);
    assert.equal(failed.status, 500);
    assert.equal((await failed.text()).includes('internal-secret'), false);
    assert.equal(count, 1);
    const preflight = await fetch(base + '/api/weather/ruta-del-cares', { method: 'OPTIONS', headers: { Origin: 'https://untrusted.test', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
    assert.equal(preflight.headers.has('access-control-allow-origin'), false);
    assert.equal((await fetch(base + '/api/unknown')).status, 404);
  });
});

test('HTTP: se limita el número de peticiones sin afectar al endpoint de salud', async () => {
  await withServer(createApp({ config: config(), service: { getRouteWeather: async () => ({ status: 'unavailable' }) } }), async (base) => {
    for (let i = 0; i < 20; i++) assert.equal((await post(base)).status, 200);
    const response = await post(base);
    assert.equal(response.status, 429);
    assert.equal((await response.json()).code, 'RATE_LIMIT');
    assert.equal((await fetch(base + '/health')).status, 200);
  });
});
