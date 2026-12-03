import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import express from 'express';
import app from '../src/app.js';
import { User } from '../src/models/User.js';
import { Role } from '../src/models/Role.js';
import { userService } from '../src/services/userService.js';
import { profileService } from '../src/services/profileService.js';
import { userRepository } from '../src/repositories/userRepository.js';
import { profileRepository } from '../src/repositories/profileRepository.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt.js';
import { authorize } from '../src/middlewares/authorize.js';
import { authenticate } from '../src/middlewares/authenticate.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import userRoutes from '../src/routes/userRoutes.js';
import roleRoutes from '../src/routes/roleRoutes.js';
import routeRoutes from '../src/routes/routeRoutes.js';
import categoryRoutes from '../src/routes/categoryRoutes.js';
import locationRoutes from '../src/routes/locationRoutes.js';
import guideRoutes from '../src/routes/guideRoutes.js';
import variantRoutes from '../src/routes/variantRoutes.js';

const adminRouters = [
  ['users', userRoutes], ['roles', roleRoutes], ['routes', routeRoutes],
  ['categories', categoryRoutes], ['locations', locationRoutes],
  ['guides', guideRoutes], ['variants', variantRoutes]
];

process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.JWT_EXPIRES_IN = '1h';

const assertNoSecrets = (data) => {
  if (!data || typeof data !== 'object') return;
  assert.equal(Object.hasOwn(data, 'passwordHash'), false);
  assert.equal(Object.hasOwn(data, 'password'), false);
  for (const value of Object.values(data)) assertNoSecrets(value);
};

test('Argon2id: hash con sal, verificación y rechazo de contraseñas o hashes inválidos', async () => {
  const password = '  Password123!  ';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.match(first, /^\$argon2id\$/);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword(password.trim(), first), false);
  assert.equal(await verifyPassword('incorrecta', first), false);
  assert.equal(await verifyPassword(password, password), false);
  assert.equal(await verifyPassword(password, '$argon2id$dañado'), false);
  await assert.rejects(hashPassword('corta'));
});

test('JWT: claims, firma, algoritmo, caducidad, emisor y configuración', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const token = signAccessToken({ userId, role: 'cliente' });
  assert.equal(verifyAccessToken(token).userId, userId);
  assert.equal(verifyAccessToken(token).role, 'cliente');
  const sign = (payload = {}, options = {}, secret = process.env.JWT_SECRET) => jwt.sign(
    { userId, role: 'cliente', ...payload }, secret,
    { algorithm: 'HS256', issuer: 'walkingalive-api', audience: 'walkingalive', subject: userId, expiresIn: '1h', ...options }
  );
  for (const invalid of [
    'token-falso', sign({}, {}, 'firma-incorrecta'), sign({}, { algorithm: 'HS384' }),
    sign({}, { expiresIn: -1 }), sign({}, { issuer: 'otro' }), sign({}, { audience: 'otro' }),
    sign({ userId: 'no-es-id' }), sign({ role: '' }), sign({}, { subject: 'otro' }),
    jwt.sign({ userId, role: 'cliente' }, process.env.JWT_SECRET, { algorithm: 'none' }),
    jwt.sign({ userId, role: 'cliente', sub: userId }, process.env.JWT_SECRET, {
      algorithm: 'HS256', issuer: 'walkingalive-api', audience: 'walkingalive'
    })
  ]) assert.throws(() => verifyAccessToken(invalid), { statusCode: 401 });
  const savedSecret = process.env.JWT_SECRET;
  try {
    process.env.JWT_SECRET = 'corto';
    assert.throws(() => signAccessToken({ userId, role: 'cliente' }), { statusCode: 500 });
  } finally { process.env.JWT_SECRET = savedSecret; }
});

test('authorize diferencia la ausencia de sesión de la falta de permisos', () => {
  const guard = authorize('administrador');
  guard({}, {}, (error) => assert.equal(error.statusCode, 401));
  guard({ user: { role: 'cliente' } }, {}, (error) => assert.equal(error.statusCode, 403));
  guard({ user: { role: 'administrador' } }, {}, (error) => assert.equal(error, undefined));
});

test('Autenticación, perfil y permisos con HTTP y MongoDB', async (t) => {
  const dbName = `rutas_auth_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    dbName, serverSelectionTimeoutMS: 5000
  });
  let server;
  try {
    await Promise.all([User.init(), Role.init()]);
    const adminRole = await Role.create({ name: 'Administrador', slug: 'administrador' });
    const clientRole = await Role.create({ name: 'Cliente', slug: 'cliente' });
    const create = (name, roleId) => userService.createUser({
      name, lastName: 'Pruebas', username: `${name}-auth`, email: `${name}@auth.test`, password: 'Password123!', roleId
    });
    const admin = await create('admin', adminRole._id);
    const client = await create('cliente', clientRole._id);
    const other = await create('otro', clientRole._id);
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const request = async (method, path, status, body, token) => {
      const response = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await response.text();
      assert.equal(response.status, status, `${method} ${path}: ${text}`);
      const data = text ? JSON.parse(text) : null;
      assertNoSecrets(data);
      return data;
    };
    const login = (email, password = 'Password123!', status = 200) => request('POST', '/auth/login', status, { email, password });
    const adminSession = await login('admin@auth.test');
    const clientSession = await login(' CLIENTE@auth.test ');
    const adminToken = adminSession.token;
    const clientToken = clientSession.token;

    await t.test('La salud pública confirma que la API está conectada a MongoDB sin exponer configuración', async () => {
      const response = await fetch(base.replace(/\/api$/, '') + '/health');
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status: 'ok', service: 'walkingalive-api' });
    });
    await t.test('Accesibilidad propia: se guarda por cuenta, vuelve en el login y valida los ajustes', async () => {
      const defaults = { theme: 'light', fontScale: 1, vision: 'standard' };
      const preferences = { theme: 'dark', fontScale: 1.3, vision: 'deuteranopia' };
      assert.deepEqual(clientSession.user.accessibility, defaults);
      // Los documentos anteriores al campo reciben los valores por defecto sin ejecutar el seed.
      await User.collection.updateOne({ _id: other._id }, { $unset: { accessibility: '' } });
      assert.deepEqual((await profileService.getOwnProfile(other._id)).accessibility, defaults);
      const changed = await request('PATCH', '/profile/me', 200, { accessibility: preferences }, clientToken);
      assert.deepEqual(changed.accessibility, preferences);
      assert.equal(changed.name, client.name);
      assert.deepEqual((await request('GET', '/profile/me', 200, undefined, clientToken)).accessibility, preferences);
      assert.deepEqual((await login('cliente@auth.test')).user.accessibility, preferences);
      assert.deepEqual((await profileService.getOwnProfile(other._id)).accessibility, defaults);
      assert.deepEqual((await request('GET', '/profile/me', 200, undefined, adminToken)).accessibility, defaults);
      for (const accessibility of [null, {}, { ...preferences, theme: 'system' }, { ...preferences, fontScale: .8 },
        { ...preferences, fontScale: 1.6 }, { ...preferences, fontScale: '1.2' }, { ...preferences, vision: 'invalid' },
        { ...preferences, roleId: String(adminRole._id) }]) {
        await request('PATCH', '/profile/me', 400, { accessibility }, clientToken);
      }
      await request('PATCH', '/profile/me', 400, { accessibility: preferences, userId: String(other._id) }, clientToken);
      await request('PATCH', '/profile/me', 401, { accessibility: preferences });
      assert.deepEqual((await request('PATCH', '/profile/me', 200, { accessibility: defaults }, clientToken)).accessibility, defaults);
    });
    await t.test('Login por username, compatibilidad sin username y unicidad del nombre de usuario', async () => {
      const byUsername = await request('POST', '/auth/login', 200, { username: ' CLIENTE-AUTH ', password: 'Password123!' });
      assert.equal(byUsername.user._id, String(client._id));
      await request('POST', '/auth/login', 400, { username: 'cliente-auth', email: 'cliente@auth.test', password: 'Password123!' });
      await request('POST', '/auth/login', 401, { username: 'no-existe', password: 'Password123!' });
      const legacy = await userService.createUser({ name: 'Sin username', lastName: 'Prueba', email: 'legacy@auth.test', password: 'Password123!', roleId: clientRole._id });
      assert.equal((await login('legacy@auth.test')).user._id, String(legacy._id));
      await request('POST', '/users', 409, { name: 'Duplicado', lastName: 'Prueba', email: 'duplicate@auth.test', username: 'cliente-auth', password: 'Password123!', roleId: String(clientRole._id) }, adminToken);
      await request('PATCH', '/profile/me', 409, { username: 'admin-auth' }, clientToken);
      await request('PATCH', '/profile/me', 200, { username: 'cliente-renombrado' }, clientToken);
      assert.equal((await request('POST', '/auth/login', 200, { username: 'cliente-renombrado', password: 'Password123!' })).user._id, String(client._id));
    });

    await t.test('Cada router protege todas sus operaciones al montarlo solo y authenticate comparte req.profile', async () => {
      const isolated = express();
      isolated.use(express.json());
      for (const [path, router] of adminRouters) isolated.use(`/${path}`, router);
      isolated.get('/context', authenticate, (req, res) => res.json({ user: req.user, profile: req.profile }));
      isolated.use(errorHandler);
      const isolatedServer = isolated.listen(0, '127.0.0.1');
      try {
        await new Promise((resolve, reject) => { isolatedServer.once('listening', resolve); isolatedServer.once('error', reject); });
        const url = `http://127.0.0.1:${isolatedServer.address().port}`;
        for (const [path] of adminRouters) {
          const operations = [
            ['GET', ''], ['HEAD', ''], ['GET', '/slug/ejemplo'], ['GET', `/${other._id}`],
            ['POST', ''], ['PATCH', `/${other._id}`], ['DELETE', `/${other._id}`],
            ...['is-active', 'status', 'restore', 'associations'].map((suffix) => ['PATCH', `/${other._id}/${suffix}`])
          ];
          for (const [method, suffix] of operations) {
            for (const [token, expected] of [[null, 401], ['token-falso', 401], [clientToken, 403]]) {
              const response = await fetch(`${url}/${path}${suffix}`, {
                method, headers: token ? { Authorization: `Bearer ${token}` } : {}
              });
              assert.equal(response.status, expected, `${method} /${path}${suffix}`);
              await response.arrayBuffer();
            }
          }
          const response = await fetch(`${url}/${path}`, { headers: { Authorization: `Bearer ${adminToken}` } });
          assert.equal(response.status, 200, `GET /${path} como administrador`);
          assertNoSecrets(await response.json());
        }
        for (const [token, account, role] of [[clientToken, client, 'cliente'], [adminToken, admin, 'administrador']]) {
          const response = await fetch(`${url}/context`, { headers: { Authorization: `Bearer ${token}` } });
          assert.equal(response.status, 200);
          const context = await response.json();
          assert.equal(context.user.userId, String(account._id));
          assert.equal(context.user.role, role);
          assert.equal(context.profile._id, String(account._id));
          assert.equal(context.profile.name, account.name);
          assert.equal(context.profile.email, account.email);
          assert.equal(String(context.profile.roleId._id), String(account.roleId._id));
          assertNoSecrets(context);
        }
      } finally {
        await new Promise((resolve) => isolatedServer.close(resolve));
      }
    });

    await t.test('Login válido y errores indistinguibles para credenciales incorrectas', async () => {
      assert.equal(adminSession.tokenType, 'Bearer');
      assert.equal(verifyAccessToken(adminToken).userId, String(admin._id));
      assert.equal(verifyAccessToken(adminToken).role, 'administrador');
      assert.equal((await userRepository.findById(client._id)).passwordHash, undefined);
      const selected = await userRepository.findByEmailWithPassword('cliente@auth.test');
      assert.match(selected.passwordHash, /^\$argon2id\$/);
      assertNoSecrets(selected.toJSON());
      assertNoSecrets(selected.toObject());
      assertNoSecrets(JSON.parse(JSON.stringify(selected)));
      assert.deepEqual(await login('cliente@auth.test', 'incorrecta', 401), await login('ausente@auth.test', 'incorrecta', 401));
      for (const body of [{}, { email: 'inválido', password: 'Password123!' }, { email: { $ne: null }, password: 'Password123!' }, { email: 'admin@auth.test', password: '' }, { email: 'admin@auth.test', password: 'Password123!', role: 'administrador' }]) {
        await request('POST', '/auth/login', 400, body);
      }
      await User.updateOne({ _id: other._id }, { passwordHash: 'Password123!' });
      await login('otro@auth.test', 'Password123!', 401);
    });

    await t.test('Todas las rutas privadas rechazan acceso anónimo y tokens falsos', async () => {
      for (const path of ['/profile/me', '/users', '/roles', '/routes', '/categories', '/locations', '/guides', '/variants']) {
        await request('GET', path, 401);
        await request('GET', path, 401, undefined, 'token-falso');
      }
      for (const header of ['Basic abc', 'Bearer', `Bearer ${clientToken} extra`]) {
        assert.equal((await fetch(base + '/profile/me', { headers: { Authorization: header } })).status, 401);
      }
    });

    await t.test('Perfil propio: consulta, cambios, conflicto de email y protección de permisos', async () => {
      const originalHash = (await userRepository.findByEmailWithPassword('cliente@auth.test')).passwordHash;
      assert.equal((await request('GET', '/profile/me', 200, undefined, clientToken))._id, String(client._id));
      const changed = await request('PATCH', '/profile/me', 200, {
        name: 'Nuevo nombre', phone: '123456789', url_image: ['https://example.test/profile.jpg']
      }, clientToken);
      assert.equal(changed.name, 'Nuevo nombre');
      assert.equal(changed.email, 'cliente@auth.test');
      assert.deepEqual(changed.url_image, ['https://example.test/profile.jpg']);
      await request('PATCH', '/profile/me', 200, { url_image: [] }, clientToken);
      assert.equal((await request('GET', '/profile/me', 200, undefined, clientToken)).url_image.length, 0);
      await request('PATCH', '/profile/me', 409, { email: 'admin@auth.test' }, clientToken);
      await request('PATCH', '/profile/me', 200, { email: 'nuevo@auth.test' }, clientToken);
      await login('nuevo@auth.test');
      for (const payload of [{}, { roleId: String(adminRole._id) }, { _id: String(other._id) }, { userId: String(other._id) }, { status: 'enabled' }, { isActive: true }, { deletedAt: null }, { passwordHash: 'injected' }, { password: 'Injected123!' }, { name: 'Cambiar', roleId: String(adminRole._id) }, { url_image: ['ftp://example.test/avatar'] }]) {
        await request('PATCH', '/profile/me', 400, payload, clientToken);
      }
      await assert.rejects(profileService.updateOwnProfile(client._id, { roleId: adminRole._id }));
      const reloaded = await userRepository.findById(client._id);
      assert.equal(String(reloaded.roleId._id), String(clientRole._id));
      assert.equal((await userRepository.findById(other._id)).name, 'otro');
      assert.equal((await userRepository.findByEmailWithPassword('nuevo@auth.test')).passwordHash, originalHash);
      assert.equal((await request('GET', '/profile/me', 200, undefined, clientToken)).name, 'Nuevo nombre');
      await request('GET', `/profile/${other._id}`, 404, undefined, clientToken);
    });

    await t.test('El repositorio de perfil limita la escritura aunque reciba campos privados', async () => {
      const before = await User.findById(client._id).select('+passwordHash').lean();
      await profileRepository.update(client._id, {
        phone: '987654321', roleId: adminRole._id, passwordHash: 'injected',
        status: 'blocked', isActive: false, deletedAt: new Date(), name: 'Perfil actualizado'
      });
      const after = await User.findById(client._id).select('+passwordHash').lean();
      assert.equal(after.phone, '987654321');
      assert.equal(after.name, 'Perfil actualizado');
      assert.equal(String(after.roleId), String(before.roleId));
      for (const field of ['passwordHash', 'status', 'isActive', 'deletedAt']) assert.deepEqual(after[field], before[field]);
      assertNoSecrets((await profileRepository.findById(client._id)).toJSON());
      await assert.rejects(profileService.getOwnProfile('no-es-un-id'), { statusCode: 400 });
      await assert.rejects(profileService.getOwnProfile(new mongoose.Types.ObjectId()), { statusCode: 404 });
    });

    await t.test('Administración protegida y CRUD compatible con ambas entradas de contraseña', async () => {
      for (const path of ['/users', '/roles', `/users/${other._id}`]) await request('GET', path, 403, undefined, clientToken);
      await request('GET', '/users', 200, undefined, adminToken);
      await request('GET', '/roles', 200, undefined, adminToken);
      for (const path of ['/routes', '/categories', '/locations', '/guides', '/variants']) {
        await request('GET', path, 403, undefined, clientToken);
        await request('POST', path, 403, {}, clientToken);
        await request('PATCH', `${path}/${other._id}`, 403, {}, clientToken);
        await request('DELETE', `${path}/${other._id}`, 403, undefined, clientToken);
      }
      const created = await request('POST', '/users', 201, {
        name: 'Creado HTTP', lastName: 'Pruebas', email: 'creado@auth.test', password: 'Initial123!', roleId: String(clientRole._id)
      }, adminToken);
      await login('creado@auth.test', 'Initial123!');
      await request('PATCH', `/users/${created._id}`, 200, { password: 'Changed123!' }, adminToken);
      await login('creado@auth.test', 'Initial123!', 401);
      await login('creado@auth.test', 'Changed123!');
      await request('PATCH', `/users/${created._id}`, 200, { passwordHash: await hashPassword('Imported123!') }, adminToken);
      await login('creado@auth.test', 'Imported123!');
      await request('PATCH', `/users/${created._id}`, 400, { password: 'Changed123!', passwordHash: 'dos' }, adminToken);
      await request('POST', '/users', 400, { name: 'Corto', lastName: 'Prueba', email: 'corto@auth.test', password: 'short', roleId: String(clientRole._id) }, adminToken);
    });

    await t.test('El rol y la disponibilidad actuales prevalecen sobre los claims antiguos', async () => {
      await User.updateOne({ _id: admin._id }, { roleId: clientRole._id });
      await request('GET', '/users', 403, undefined, adminToken);
      await User.updateOne({ _id: admin._id }, { roleId: adminRole._id });
      for (const mutation of [{ isActive: false }, { status: 'blocked' }, { deletedAt: new Date() }]) {
        await User.updateOne({ _id: admin._id }, mutation);
        await request('GET', '/profile/me', 401, undefined, adminToken);
        await login('admin@auth.test', 'Password123!', 401);
        await User.updateOne({ _id: admin._id }, { isActive: true, status: 'enabled', deletedAt: null });
      }
      for (const mutation of [{ isActive: false }, { status: 'blocked' }, { deletedAt: new Date() }]) {
        await Role.updateOne({ _id: adminRole._id }, mutation);
        await request('GET', '/profile/me', 401, undefined, adminToken);
        await login('admin@auth.test', 'Password123!', 401);
        await Role.updateOne({ _id: adminRole._id }, { isActive: true, status: 'enabled', deletedAt: null });
      }
      await User.deleteOne({ _id: admin._id });
      await request('GET', '/profile/me', 401, undefined, adminToken);
    });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
