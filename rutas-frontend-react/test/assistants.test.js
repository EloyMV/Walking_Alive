import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recommendationService } from '../src/IA/recommendations/recommendationService.js';
import { chatService } from '../src/IA/chat/chatService.js';
import { setAccessToken, getAccessToken } from '../src/utils/authSession.js';

test('Recomendaciones envía preferencias al backend IA, por slug y sin JWT', async (t) => {
  let call;
  t.mock.method(globalThis, 'fetch', async (url, settings) => {
    call = { url, settings };
    return Response.json({ status: 'recommended', variant: { id: 'option' }, explanation: 'Encaja' });
  });
  setAccessToken('private-token');
  try {
    const preferences = { experience: 'beginner', transport: 'any', maxPrice: '0' };
    await recommendationService.recommend('ruta/con espacios', preferences, 'EUR');
    assert.equal(call.url, 'http://localhost:3002/api/ai/recommendations/ruta%2Fcon%20espacios');
    assert.deepEqual(JSON.parse(call.settings.body), { currency: 'EUR', preferences });
    assert.equal(call.settings.headers.Authorization, undefined);
  } finally { setAccessToken(null); }
});

test('El chat envía la pregunta, el historial y la variante actual sin exponer la sesión', async (t) => {
  let call;
  t.mock.method(globalThis, 'fetch', async (url, settings) => {
    call = { url, settings };
    return Response.json({ answer: 'Esta variante incluye transporte.' });
  });
  setAccessToken('private-token');
  try {
    const history = [{ role: 'user', content: '¿Cuál?' }, { role: 'assistant', content: 'La corta' }];
    await chatService.ask('ruta', { message: '¿Incluye transporte?', history, variantId: 'current', currency: 'USD' });
    assert.equal(call.url, 'http://localhost:3002/api/ai/chat/ruta');
    assert.deepEqual(JSON.parse(call.settings.body), { message: '¿Incluye transporte?', history, variantId: 'current', currency: 'USD' });
    assert.equal(call.settings.headers.Authorization, undefined);
  } finally { setAccessToken(null); }
});

test('Errores de los asistentes conservan la sesión y permiten distinguir las consultas canceladas', async (t) => {
  setAccessToken('private-token');
  try {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'No disponible', code: 'AI_UNAVAILABLE' }, { status: 503 }));
    await assert.rejects(chatService.ask('ruta', { message: 'Hola', history: [] }), { status: 503, code: 'AI_UNAVAILABLE' });
    assert.equal(getAccessToken(), 'private-token');
    const controller = new AbortController(); controller.abort();
    t.mock.method(globalThis, 'fetch', async () => { throw new DOMException('Cancelado', 'AbortError'); });
    await assert.rejects(recommendationService.recommend('ruta', {}, 'EUR', { signal: controller.signal }), { name: 'AbortError' });
  } finally { setAccessToken(null); }
});

test('Las respuestas incompletas no se presentan como recomendaciones o mensajes válidos', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'recommended' }));
  await assert.rejects(recommendationService.recommend('ruta', {}, 'EUR'), /válida/);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ answer: '' }));
  await assert.rejects(chatService.ask('ruta', { message: 'Hola', history: [] }), /válida/);
});
