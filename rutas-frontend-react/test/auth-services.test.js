import { API_URL, AI_API_URL } from '../src/config/api.js';
import { chatService } from '../src/IA/chat/chatService.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { request } from '../src/services/api.js';
import { authService } from '../src/services/authService.js';
import { profileService } from '../src/services/profileService.js';
import { getAccessToken, setAccessToken } from '../src/utils/authSession.js';

test('El login permite email o usuario, conserva la contraseña y no envía otra sesión', async (t) => {
  setAccessToken('previous-token');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    return Response.json({ token: 'new-token', user: { name: 'Prueba' } });
  });
  try {
    await authService.login(' USUARIO ', '  Password123!  ');
    await authService.login(' EXAMPLE@EMAIL.TEST ', '2468');
    assert.deepEqual(JSON.parse(calls[0].options.body), { username: 'usuario', password: '  Password123!  ' });
    assert.deepEqual(JSON.parse(calls[1].options.body), { email: 'example@email.test', password: '2468' });
    assert.equal(calls[0].options.headers.get('Authorization'), null);
    assert.match(calls[0].url, /\/auth\/login$/);
  } finally { setAccessToken(null); }
});

test('Las peticiones de perfil añaden el token y conservan el contenido enviado', async (t) => {
  setAccessToken('valid-token');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    return Response.json({ name: 'Actualizado' });
  });
  try {
    await profileService.get();
    await profileService.update({ name: 'Actualizado', url_image: [] });
    await request('/routes', { headers: { 'X-Test': 'preserved' } });
    assert.equal(calls[0].options.headers.get('Authorization'), 'Bearer valid-token');
    assert.match(calls[0].url, /\/profile\/me$/);
    assert.equal(calls[1].options.method, 'PATCH');
    assert.deepEqual(JSON.parse(calls[1].options.body), { name: 'Actualizado', url_image: [] });
    assert.equal(calls[2].options.headers.get('X-Test'), 'preserved');
    assert.equal(calls[2].options.headers.get('Authorization'), 'Bearer valid-token');
    const controller = new AbortController();
    const accessibility = { theme: 'dark', fontScale: 1.2, vision: 'contrast' };
    await profileService.update({ accessibility }, { signal: controller.signal });
    assert.equal(calls[3].options.signal, controller.signal);
    assert.deepEqual(JSON.parse(calls[3].options.body), { accessibility });
    assert.equal(calls[3].options.headers.get('Authorization'), 'Bearer valid-token');
  } finally { setAccessToken(null); }
});

test('Un 401 cierra la sesión; un 403 o un error de login la conservan', async (t) => {
  let status = 403;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Acceso rechazado' }, { status }));
  try {
    setAccessToken('active-token');
    await assert.rejects(request('/users'), { status: 403 });
    assert.equal(getAccessToken(), 'active-token');
    status = 401;
    await assert.rejects(authService.login('wrong', 'invalid'), { status: 401 });
    assert.equal(getAccessToken(), 'active-token');
    await assert.rejects(profileService.get(), { status: 401 });
    assert.equal(getAccessToken(), null);
  } finally { setAccessToken(null); }
});

test('Un 401 de una petición anterior no borra una sesión nueva', async (t) => {
  let finish;
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { finish = resolve; }));
  setAccessToken('old-token');
  const pending = profileService.get();
  setAccessToken('new-token');
  finish(Response.json({ message: 'Token caducado' }, { status: 401 }));
  await assert.rejects(pending, { status: 401 });
  assert.equal(getAccessToken(), 'new-token');
  setAccessToken(null);
});

test('Un fallo de conexión permite reintentar sin perder el token', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  setAccessToken('active-token');
  try {
    await assert.rejects(profileService.get(), { message: /No se pudo conectar con el servidor/ });
    assert.equal(getAccessToken(), 'active-token');
  } finally { setAccessToken(null); }
});

test('Logout envía el JWT al backend y espera la confirmación de la revocación', async (t) => {
  setAccessToken('session-to-revoke');
  let finish;
  let call;
  t.mock.method(globalThis, 'fetch', (url, options) => {
    call = { url, options };
    return new Promise((resolve) => { finish = resolve; });
  });
  try {
    const pending = authService.logout();
    assert.match(call.url, /\/auth\/logout$/);
    assert.equal(call.options.method, 'POST');
    assert.equal(call.options.headers.get('Authorization'), 'Bearer session-to-revoke');
    assert.equal(getAccessToken(), 'session-to-revoke');
    finish(new Response(null, { status: 204 }));
    assert.equal(await pending, null);
  } finally { setAccessToken(null); }
});

test('Un logout sin conexión o con error de servidor conserva la sesión para reintentar', async (t) => {
  let offline = true;
  t.mock.method(globalThis, 'fetch', async () => {
    if (offline) throw new TypeError('Offline');
    return Response.json({ message: 'Error interno del servidor' }, { status: 500 });
  });
  setAccessToken('session-to-revoke');
  try {
    await assert.rejects(authService.logout(), { message: /No se pudo conectar/ });
    assert.equal(getAccessToken(), 'session-to-revoke');
    offline = false;
    await assert.rejects(authService.logout(), { status: 500 });
    assert.equal(getAccessToken(), 'session-to-revoke');
  } finally { setAccessToken(null); }
});

test('El interceptor respeta Headers y evita enviar credenciales antiguas o anónimas', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(options);
    return Response.json({ ok: true });
  });
  const headers = new Headers({ 'X-Test': 'preserved', 'Authorization': 'Bearer obsolete', 'Content-Type': 'application/custom+json' });
  setAccessToken('current-token');
  try {
    await request('/routes', { headers });
    await request('/auth/login', { authenticated: false, headers });
    assert.equal(calls[0].headers.get('Authorization'), 'Bearer current-token');
    assert.equal(calls[0].headers.get('Content-Type'), 'application/custom+json');
    assert.equal(calls[0].headers.get('X-Test'), 'preserved');
    assert.equal(calls[1].headers.get('Authorization'), null);
    assert.equal(headers.get('Authorization'), 'Bearer obsolete');
    assert.equal('authenticated' in calls[1], false);
  } finally { setAccessToken(null); }
});

test('La API privada y los asistentes comparten gateway y separan sus credenciales', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    return Response.json({ answer: 'Respuesta pública.' });
  });
  setAccessToken('session-private');
  try {
    await profileService.get();
    await chatService.ask('ruta', { message: 'Hola', history: [] });
    assert.equal(API_URL, 'http://localhost:3002/api');
    assert.equal(AI_API_URL, API_URL + '/ai');
    assert.equal(calls[0].url, API_URL + '/profile/me');
    assert.equal(calls[1].url, AI_API_URL + '/chat/ruta');
    assert.equal(new Headers(calls[0].options.headers).get('Authorization'), 'Bearer session-private');
    assert.equal(new Headers(calls[1].options.headers).has('Authorization'), false);
  } finally { setAccessToken(null); }
});
