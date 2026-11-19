import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAdminProfile, loginDestination } from '../src/utils/authAccess.js';

const admin = {
  status: 'enabled', isActive: true, deletedAt: null,
  roleId: { name: 'Administrador', status: 'enabled', isActive: true, deletedAt: null }
};

test('El acceso administrativo exige un perfil y un rol habilitados', () => {
  assert.equal(isAdminProfile(admin), true);
  assert.equal(isAdminProfile({ ...admin, roleId: { ...admin.roleId, name: ' ADMINISTRADOR ' } }), true);
  for (const profile of [null, {}, { role: 'administrador' },
    { ...admin, status: 'blocked' }, { ...admin, isActive: false }, { ...admin, deletedAt: new Date() },
    { ...admin, roleId: null }, { ...admin, roleId: { ...admin.roleId, name: 'Cliente' } },
    { ...admin, roleId: { ...admin.roleId, name: 'Guía' } },
    { ...admin, roleId: { ...admin.roleId, status: 'blocked' } },
    { ...admin, roleId: { ...admin.roleId, isActive: false } },
    { ...admin, roleId: { ...admin.roleId, deletedAt: new Date() } }
  ]) assert.equal(isAdminProfile(profile), false);
});

test('El destino tras el login conserva rutas internas y evita destinos externos o bucles', () => {
  assert.equal(loginDestination('/users'), '/users');
  assert.equal(loginDestination('/routes?difficulty=fácil#list'), '/routes?difficulty=fácil#list');
  for (const from of [undefined, null, '', {}, 'https://example.test', '//example.test', '/\\example.test', '/login', '/login/', '/login?from=/users', '/login#form']) {
    assert.equal(loginDestination(from), '/routes');
  }
});

test('El login permite volver al perfil y usa su destino privado sin bucles', () => {
  assert.equal(loginDestination('/profile?tab=images', '/profile'), '/profile?tab=images');
  for (const from of [undefined, null, '', {}, 'https://example.test', '//example.test', '/\\example.test', '/login', '/login/', '/login?from=/users', '/login#form']) {
    assert.equal(loginDestination(from, '/profile'), '/profile');
  }
});
