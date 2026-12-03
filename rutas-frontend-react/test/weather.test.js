import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weatherService } from '../src/IA/weather/weatherService.js';
import { setAccessToken, getAccessToken } from '../src/utils/authSession.js';
import { initialWeatherDate, weatherDateRange, formatWeatherValue, weatherDescription } from '../src/IA/weather/weatherFormat.js';

test('El tiempo usa el backend IA por slug sin enviar el JWT de la sesión', async (t) => {
  let call;
  t.mock.method(globalThis, 'fetch', async (url, settings) => { call = { url, settings }; return Response.json({ status: 'available' }); });
  setAccessToken('private-token');
  try {
    await weatherService.getRouteWeather('ruta/con espacios', { date: '2026-11-27', variantId: 'variant', currency: 'USD' });
    assert.equal(call.url, 'http://localhost:3002/api/ai/weather/ruta%2Fcon%20espacios');
    assert.equal(call.settings.method, 'POST');
    assert.equal(call.settings.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(call.settings.body), { date: '2026-11-27', variantId: 'variant', currency: 'USD' });
  } finally { setAccessToken(null); }
});

test('Un fallo del tiempo no borra la sesión y las consultas canceladas se distinguen', async (t) => {
  setAccessToken('private-token');
  try {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Servicio no disponible' }, { status: 503 }));
    await assert.rejects(weatherService.getRouteWeather('ruta', {}), { status: 503, message: 'Servicio no disponible' });
    assert.equal(getAccessToken(), 'private-token');
    const controller = new AbortController();
    controller.abort();
    t.mock.method(globalThis, 'fetch', async () => { throw new DOMException('Abortado', 'AbortError'); });
    await assert.rejects(weatherService.getRouteWeather('ruta', {}, { signal: controller.signal }), { name: 'AbortError' });
  } finally { setAccessToken(null); }
});

test('La fecha inicial respeta la salida y no sustituye fechas pasadas o lejanas por hoy', () => {
  const now = new Date('2026-11-26T12:00:00Z');
  assert.deepEqual(weatherDateRange(now), { min: '2026-11-26', max: '2026-12-11' });
  assert.equal(initialWeatherDate('2026-11-26T23:30:00Z', now), '2026-11-27');
  assert.equal(initialWeatherDate('2026-12-12T12:00:00Z', now), '');
  assert.equal(initialWeatherDate('2026-11-25T12:00:00Z', now), '');
  assert.equal(initialWeatherDate(null, now), '2026-11-26');
});

test('La previsión distingue cero de ausencia de datos y traduce los códigos meteorológicos', () => {
  assert.equal(formatWeatherValue(0, '°C'), '0 °C');
  assert.equal(formatWeatherValue(null, '°C'), 'Sin datos');
  assert.equal(formatWeatherValue(undefined, '%'), 'Sin datos');
  assert.equal(weatherDescription(0), 'Cielo despejado');
  assert.equal(weatherDescription(null), 'Estado del cielo sin datos');
  assert.equal(weatherDescription(95), 'Tormentas');
});
