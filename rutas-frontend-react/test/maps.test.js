import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routeAccess, isGoogleMapsDirectionsUrl } from '../src/IA/maps/maps.js';
import { mapsService } from '../src/IA/maps/mapsService.js';
import { getAccessToken, setAccessToken } from '../src/utils/authSession.js';

const product = { locationId: { name: 'Parque', meetingPoint: 'Entrada #1 & parking', region: 'Granada', country: 'España', latitude: 37, longitude: -3 } };
test('El enlace de Maps prioriza el punto de encuentro y no pide ni envía la ubicación del usuario', () => {
  const access = routeAccess(product, 'walking');
  const url = new URL(access.mapsUrl);
  assert.deepEqual(access.coordinates, { latitude: 37, longitude: -3 });
  assert.match(url.searchParams.get('destination'), /^Entrada #1 & parking/);
  assert.equal(url.searchParams.get('origin'), null);
  assert.equal(url.searchParams.get('travelmode'), 'walking');
  assert.equal(isGoogleMapsDirectionsUrl(access.mapsUrl), true);
  for (const url of ['javascript:alert(1)', 'https://evil.test/maps/dir/?api=1', 'https://www.google.com/maps/dir/?api=1', 'https://google.com.evil.test/maps/dir/']) assert.equal(isGoogleMapsDirectionsUrl(url), false);
});

test('Una ubicación sin coordenadas conserva la búsqueda; cero es válido y los valores fuera de rango se rechazan', () => {
  assert.equal(routeAccess({}), null);
  assert.equal(routeAccess(product, 'flight'), null);
  for (const coords of [{ latitude: null, longitude: null }, { latitude: '37', longitude: -3 }, { latitude: 91, longitude: 0 }]) {
    const access = routeAccess({ locationId: { name: 'Parque', ...coords } });
    assert.equal(access.coordinates, null);
    assert.equal(new URL(access.mapsUrl).searchParams.get('destination'), 'Parque');
  }
  assert.equal(new URL(routeAccess({ locationId: { latitude: 0, longitude: 0 } }).mapsUrl).searchParams.get('destination'), '0,0');
});

test('El asistente de Maps usa slug, modo y variante sin JWT; los errores no cierran la sesión', async t => {
  const calls = [];
  const controller = new AbortController();
  let response = { status: 'available', routeSlug: 'ruta', variantId: 'a'.repeat(24), travelMode: 'walking', mapsUrl: routeAccess(product, 'walking').mapsUrl, destination: {}, analysis: { status: 'available', text: 'Confirma el encuentro.' } };
  t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push({ url, options }); return Response.json(response); });
  setAccessToken('private-session-token');
  try {
    const result = await mapsService.guide('ruta', { variantId: 'a'.repeat(24), travelMode: 'walking' }, { signal: controller.signal });
    assert.equal(result.analysis.status, 'available');
    assert.match(calls[0].url, /\/maps\/ruta$/);
    assert.equal(new Headers(calls[0].options.headers).has('Authorization'), false);
    assert.deepEqual(JSON.parse(calls[0].options.body), { currency: 'EUR', variantId: 'a'.repeat(24), travelMode: 'walking' });
    controller.abort();
    assert.equal(calls[0].options.signal.aborted, true);
    response = { ...response, mapsUrl: 'https://evil.test/' };
    await assert.rejects(mapsService.guide('ruta', { variantId: 'a'.repeat(24), travelMode: 'walking' }), /válida/);
    response = { status: 'unavailable', message: 'Sin destino' };
    assert.equal((await mapsService.guide('ruta', {})).status, 'unavailable');
    assert.equal(getAccessToken(), 'private-session-token');
  } finally { setAccessToken(null); }
});
