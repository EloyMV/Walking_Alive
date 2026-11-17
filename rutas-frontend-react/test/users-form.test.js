import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getEntityConfig } from '../src/features/entities/entityConfigs.js';
import { createEntitySchema, getEntityDefaultValues } from '../src/features/entities/entitySchema.js';

const config = getEntityConfig('users');
const roleId = '507f1f77bcf86cd799439011';
const form = {
  ...getEntityDefaultValues(config), roleId, name: 'Ana', lastName: 'Pruebas',
  email: 'ana@example.test', password: '  Password123!  '
};

test('Crear usuarios produce credenciales válidas y normaliza los datos del perfil', () => {
  const schema = createEntitySchema(config);
  const payload = schema.parse({ ...form, username: ' ANA.TEST ', email: ' ANA@EXAMPLE.TEST ' });
  assert.equal(payload.username, 'ana.test');
  assert.equal(payload.email, 'ana@example.test');
  assert.equal(payload.password, form.password);
  assert.equal(payload.roleId, roleId);
  assert.equal(payload.isActive, true);
  assert.deepEqual(payload.url_image, []);
  assert.equal(Object.hasOwn(schema.parse(form), 'username'), false);
  for (const changes of [{ roleId: '' }, { roleId: null }, { email: 'inválido' }, { password: '' }, { password: 'corta' }]) {
    assert.equal(schema.safeParse({ ...form, ...changes }).success, false);
  }
});

test('Editar un perfil conserva su contraseña y convierte el rol poblado en un ID', () => {
  const defaults = getEntityDefaultValues(config, {
    ...form, roleId: { _id: roleId, name: 'Administrador' },
    passwordHash: 'hash-privado', url_image: ['https://example.test/avatar.jpg']
  });
  assert.equal(defaults.password, '');
  assert.equal(defaults.roleId, roleId);
  assert.equal(Object.hasOwn(defaults, 'passwordHash'), false);
  const payload = createEntitySchema(config, { editing: true }).parse(defaults);
  assert.equal(Object.hasOwn(payload, 'password'), false);
  assert.equal(Object.hasOwn(payload, 'passwordHash'), false);
  assert.deepEqual(payload.url_image, ['https://example.test/avatar.jpg']);
});

test('Usuarios antiguos sin username se editan y un username vacío no sustituye el existente', () => {
  const schema = createEntitySchema(config, { editing: true });
  for (const username of ['', '   ', undefined]) {
    const payload = schema.parse({ ...form, username, password: '' });
    assert.equal(Object.hasOwn(payload, 'username'), false);
    assert.equal(Object.hasOwn(payload, 'password'), false);
  }
  for (const username of ['ab', 'nombre con espacios', 'usuario@inválido']) {
    assert.equal(schema.safeParse({ ...form, username }).success, false);
  }
});

test('Cambiar contraseña conserva sus espacios y los datos de gestión no filtran secretos ni IDs propios', () => {
  const payload = createEntitySchema(config, { editing: true }).parse({
    ...form, isActive: 'false', phone: '', url_image: [],
    _id: 'otro-usuario', passwordHash: 'injected', profile: { role: 'administrador' }
  });
  assert.equal(payload.password, form.password);
  assert.equal(payload.isActive, false);
  assert.equal(payload.phone, null);
  for (const key of ['_id', 'passwordHash', 'profile']) assert.equal(Object.hasOwn(payload, key), false);
  assert.equal(createEntitySchema(config, { editing: true }).safeParse({ ...form, password: 'corta' }).success, false);
});
