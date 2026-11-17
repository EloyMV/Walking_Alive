import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { Role } from '../src/models/Role.js';
import { RevokeToken } from '../src/models/RevokeToken.js';
import { userService } from '../src/services/userService.js';
import { authService } from '../src/services/authService.js';
import { revokeTokenRepository } from '../src/repositories/revokeTokenRepository.js';
import { hashAccessToken, signAccessToken, verifyAccessToken } from '../src/utils/jwt.js';
import { authenticate } from '../src/middlewares/authenticate.js';
import { profileService } from '../src/services/profileService.js';

process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';

test('Cada sesión recibe un JWT diferente y revoke_token declara limpieza por caducidad', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const first = signAccessToken({ userId, role: 'cliente' });
  const second = signAccessToken({ userId, role: 'cliente' });
  assert.notEqual(first, second);
  assert.notEqual(verifyAccessToken(first).jti, verifyAccessToken(second).jti);
  assert.equal(RevokeToken.collection.collectionName, 'revoke_token');
  assert.ok(RevokeToken.schema.indexes().some(([fields, options]) => fields.expiresAt === 1 && options.expireAfterSeconds === 0));
});

test('authenticate rechaza los tokens revocados antes de cargar el perfil', async (t) => {
  const token = signAccessToken({ userId: new mongoose.Types.ObjectId().toString(), role: 'cliente' });
  t.mock.method(revokeTokenRepository, 'isRevoked', async () => true);
  const profileLookup = t.mock.method(profileService, 'getOwnProfile', async () => { throw new Error('No debe cargar el perfil'); });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const headers = {};
  let failure;
  await authenticate(req, { set: (key, value) => { headers[key] = value; } }, (error) => { failure = error; });
  assert.equal(failure?.statusCode, 401);
  assert.equal(headers['WWW-Authenticate'], 'Bearer');
  assert.equal(profileLookup.mock.callCount(), 0);
  assert.equal(req.user, undefined);
  assert.equal(req.profile, undefined);
});

test('Logout persistido y rechazo de JWT revocados con HTTP y MongoDB', async (t) => {
  const dbName = `rutas_revoke_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 5000 });
  let server;
  try {
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    const role = await Role.create({ name: 'Cliente', slug: 'cliente-revoke' });
    const user = await userService.createUser({ name: 'Logout', lastName: 'Pruebas', email: 'logout@example.test', password: 'Password123!', roleId: role._id });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const request = async (method, path, status, token, body) => {
      const response = await fetch(base + path, {
        method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await response.text();
      assert.equal(response.status, status, `${method} ${path}: ${text}`);
      if (status === 204) { assert.equal(text, ''); return null; }
      return JSON.parse(text);
    };
    const login = () => request('POST', '/auth/login', 200, undefined, { email: user.email, password: 'Password123!' });
    const first = await login();
    const second = await login();
    assert.notEqual(first.token, second.token);

    await t.test('Solo los JWT válidos pueden solicitar una revocación', async () => {
      await request('POST', '/auth/logout', 401);
      await request('POST', '/auth/logout', 401, 'token-falso');
      const expired = jwt.sign({ userId: String(user._id), role: 'cliente' }, process.env.JWT_SECRET, {
        algorithm: 'HS256', subject: String(user._id), issuer: 'walkingalive-api', audience: 'walkingalive', expiresIn: -1
      });
      await request('POST', '/auth/logout', 401, expired);
      assert.equal(await RevokeToken.countDocuments(), 0);
    });

    await t.test('El logout guarda únicamente el hash del JWT autenticado y bloquea su reutilización', async () => {
      await request('GET', '/profile/me', 200, first.token);
      await request('POST', '/auth/logout', 204, first.token, { token: second.token, userId: String(new mongoose.Types.ObjectId()), expiresAt: '9999-01-01' });
      const record = await RevokeToken.findOne({ tokenHash: hashAccessToken(first.token) }).lean();
      assert.ok(record);
      assert.equal(String(record.userId), String(user._id));
      assert.equal(record.expiresAt.getTime(), verifyAccessToken(first.token).exp * 1000);
      assert.ok(record.revokedAt instanceof Date);
      assert.equal(record.token, undefined);
      assert.equal(record.accessToken, undefined);
      assert.notEqual(record.tokenHash, first.token);
      for (const path of ['/profile/me', '/routes', '/categories', '/locations', '/guides', '/variants', '/users', '/roles']) {
        await request('GET', path, 401, first.token);
      }
      await request('POST', '/auth/logout', 401, first.token);
      assert.equal(await RevokeToken.countDocuments(), 1);
      await request('GET', '/profile/me', 200, second.token);
      const fresh = await login();
      assert.notEqual(first.token, fresh.token);
      await request('GET', '/profile/me', 200, fresh.token);
    });

    await t.test('Si falla la persistencia, el logout no informa de un cierre completado', async (t) => {
      t.mock.method(revokeTokenRepository, 'revoke', async () => { throw new Error('Database unavailable'); });
      const result = await request('POST', '/auth/logout', 500, second.token);
      assert.equal(result.message, 'Error interno del servidor');
      assert.equal(await revokeTokenRepository.isRevoked(hashAccessToken(second.token)), false);
    });

    await t.test('La revocación concurrente se guarda una sola vez y persiste fuera de la sesión HTTP', async () => {
      await request('GET', '/profile/me', 200, second.token);
      const payload = verifyAccessToken(second.token);
      const context = { userId: payload.userId, tokenHash: hashAccessToken(second.token), expiresAt: new Date(payload.exp * 1000) };
      await Promise.all([authService.logout(context), authService.logout(context), authService.logout(context)]);
      assert.equal(await RevokeToken.countDocuments({ tokenHash: context.tokenHash }), 1);
      assert.equal(await revokeTokenRepository.isRevoked(context.tokenHash), true);
      await request('GET', '/profile/me', 401, second.token);
    });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
