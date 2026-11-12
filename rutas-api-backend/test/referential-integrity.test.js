import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { createAdminSession } from '../test-support/adminSession.js';
import { roleService } from '../src/services/roleService.js';
import { userService } from '../src/services/userService.js';
import { categoryService } from '../src/services/categoryService.js';
import { locationService } from '../src/services/locationService.js';
import { guideService } from '../src/services/guideService.js';
import { routeService } from '../src/services/routeService.js';
import { variantService } from '../src/services/variantService.js';

const services = {
  Role: roleService, User: userService, Category: categoryService,
  Location: locationService, Guide: guideService, Route: routeService, Variant: variantService
};
const relations = [
  { child: 'User', parent: 'Role', field: 'roleId', required: true, parentLabel: 'Rol', childLabel: 'Usuario' },
  { child: 'Guide', parent: 'User', field: 'userId', required: true, parentLabel: 'Usuario', childLabel: 'Guía' },
  { child: 'Variant', parent: 'Route', field: 'routeId', required: true, parentLabel: 'Ruta', childLabel: 'Variante' },
  { child: 'Route', parent: 'Category', field: 'categoryId', parentLabel: 'Categoría', childLabel: 'Ruta' },
  { child: 'Route', parent: 'Location', field: 'locationId', parentLabel: 'Ubicación', childLabel: 'Ruta' },
  { child: 'Route', parent: 'Guide', field: 'guideId', parentLabel: 'Guía', childLabel: 'Ruta' },
  { child: 'Route', parent: 'User', field: 'createdByUserId', parentLabel: 'Usuario', childLabel: 'Ruta' }
];
const idOf = (record) => record?._id ?? record;
const raw = (entity, record) => mongoose.model(entity).collection.findOne({ _id: idOf(record) });
const alter = (entity, record, data) => mongoose.model(entity).collection.updateOne({ _id: idOf(record) }, { $set: data });
const update = (entity, record, data) => services[entity][`update${entity}`](idOf(record), data);
const validStatus = (entity) => entity === 'Route' ? 'finalizado' : 'reviewed';

test('Integridad restrictiva de todas las relaciones en services con MongoDB', async (t) => {
  const dbName = `rutas_integrity_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    dbName, serverSelectionTimeoutMS: 5000
  });
  let sequence = 0;
  let server;
  try {
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

    // Cada caso crea sus propios registros, sin depender del orden de otras pruebas.
    const payload = async (entity, extra = {}) => {
      const suffix = ++sequence;
      switch (entity) {
        case 'Role': return { name: `Rol integridad ${suffix}`, ...extra };
        case 'Category': return { name: `Categoría integridad ${suffix}`, ...extra };
        case 'Location': return { name: `Ubicación integridad ${suffix}`, latitude: 39.4, longitude: -0.4, ...extra };
        case 'User': return {
          name: 'Ana', lastName: `Integridad ${suffix}`, email: `ana-${suffix}@integrity.test`, passwordHash: 'hash-local',
          roleId: Object.hasOwn(extra, 'roleId') ? extra.roleId : idOf(await create('Role')), ...extra
        };
        case 'Guide': return {
          name: `Guía integridad ${suffix}`, email: `guide-${suffix}@integrity.test`, licenseNumber: `INT-${suffix}`,
          userId: Object.hasOwn(extra, 'userId') ? extra.userId : idOf(await create('User')), ...extra
        };
        case 'Route': return {
          title: `Ruta integridad ${suffix}`, location: 'Valencia', distanceKm: 5, difficulty: 'fácil', ...extra
        };
        case 'Variant': return {
          name: `Variante integridad ${suffix}`, sku: `INT-${suffix}`, price: '12.50', currency: 'EUR', capacity: 10,
          routeId: Object.hasOwn(extra, 'routeId') ? extra.routeId : idOf(await create('Route')), ...extra
        };
        default: throw new Error(`Entidad de prueba desconocida: ${entity}`);
      }
    };
    const create = async (entity, extra) => services[entity][`create${entity}`](await payload(entity, extra));
    const pair = async (relation) => {
      const parent = await create(relation.parent);
      const child = await create(relation.child, { [relation.field]: idOf(parent) });
      return { parent, child };
    };
    const rejectsRelation = async (operation, relation, statusCode, dependent = false) => {
      await assert.rejects(operation, (error) => {
        assert.equal(error.statusCode, statusCode, error.message);
        const label = dependent ? relation.childLabel : relation.parentLabel;
        assert.match(error.message, new RegExp(`${relation.field}|${label}`, 'iu'));
        return true;
      });
    };
    const rejectsWithoutWrite = async (entity, record, operation, relation, statusCode, dependent = false) => {
      const before = await raw(entity, record);
      await rejectsRelation(operation(), relation, statusCode, dependent);
      assert.deepEqual(await raw(entity, record), before, 'El rechazo no debe modificar el registro');
    };

    for (const relation of relations) {
      const { child: childEntity, parent: parentEntity, field } = relation;

      await t.test(`${childEntity}.${field}: crear y editar comprueban existencia, actividad y borrado`, async () => {
        const { parent, child } = await pair(relation);
        const childPayload = await payload(childEntity, { [field]: idOf(parent) });
        const cases = [
          { value: 'id-inválido', statusCode: 400 },
          { value: new mongoose.Types.ObjectId(), statusCode: 404 }
        ];
        const inactive = await create(parentEntity);
        await alter(parentEntity, inactive, { isActive: false });
        cases.push({ value: idOf(inactive), statusCode: 409 });
        const deleted = await create(parentEntity);
        await alter(parentEntity, deleted, { isActive: false, deletedAt: new Date() });
        cases.push({ value: idOf(deleted), statusCode: 404 });

        for (const { value, statusCode } of cases) {
          const count = await mongoose.model(childEntity).collection.countDocuments();
          await rejectsRelation(
            services[childEntity][`create${childEntity}`]({ ...childPayload, [field]: value }), relation, statusCode
          );
          assert.equal(await mongoose.model(childEntity).collection.countDocuments(), count, 'No se debe insertar el hijo inválido');
          await rejectsWithoutWrite(childEntity, child, () => update(childEntity, child, { [field]: value }), relation, statusCode);
          await rejectsWithoutWrite(childEntity, child,
            () => services[childEntity].updateAssociations(idOf(child), { [field]: value }), relation, statusCode);
        }

        if (relation.required) {
          await rejectsRelation(services[childEntity][`create${childEntity}`]({ ...childPayload, [field]: null }), relation, 400);
          const omitted = { ...childPayload };
          delete omitted[field];
          await rejectsRelation(services[childEntity][`create${childEntity}`](omitted), relation, 400);
          await rejectsWithoutWrite(childEntity, child, () => update(childEntity, child, { [field]: null }), relation, 400);
        } else {
          assert.ok(await create(childEntity, { [field]: null }));
          assert.ok(await create(childEntity));
          const detached = await services[childEntity].updateAssociations(idOf(child), { [field]: null });
          assert.equal(detached[field], null);
          await update(childEntity, child, { [field]: idOf(parent) });
          await alter(parentEntity, parent, { isActive: false });
          const detachedAndDisabled = await update(childEntity, child, { [field]: null, isActive: false });
          assert.equal(detachedAndDisabled[field], null);
          assert.equal(detachedAndDisabled.isActive, false);
        }
      });

      await t.test(`${childEntity}.${field}: borrar y desactivar el padre protege dependientes y todos los alias`, async () => {
        const { parent, child } = await pair(relation);
        const service = services[parentEntity];
        const operations = [
          () => service.softDelete(idOf(parent)),
          () => service[`delete${parentEntity}`](idOf(parent)),
          () => service.changeIsActive(idOf(parent), false),
          () => service.setActivation(idOf(parent), false),
          () => update(parentEntity, parent, { isActive: false })
        ];
        if (typeof service.deleteEntity === 'function') operations.push(() => service.deleteEntity(idOf(parent)));
        if (typeof service.update === 'function') operations.push(() => service.update(idOf(parent), { isActive: false }));

        // El servicio rechaza tipos que Mongoose podría convertir y usar para saltarse el bloqueo.
        for (const isActive of ['false', '0', 'true', 0, 1, null]) {
          const before = await raw(parentEntity, parent);
          await assert.rejects(update(parentEntity, parent, { isActive }), (error) => {
            assert.equal(error.statusCode, 400, error.message);
            assert.match(error.message, /isActive/iu);
            return true;
          });
          assert.deepEqual(await raw(parentEntity, parent), before, 'Un isActive inválido no debe modificar el padre');
        }

        // Un hijo desactivado pero no borrado también debe bloquear; un borrado activo heredado tampoco se ignora.
        for (const state of [
          { isActive: true, deletedAt: null },
          { isActive: false, deletedAt: null },
          { isActive: true, deletedAt: new Date() }
        ]) {
          await alter(childEntity, child, state);
          for (const operation of operations) {
            const childBefore = await raw(childEntity, child);
            await rejectsWithoutWrite(parentEntity, parent, operation, relation, 409, true);
            assert.deepEqual(await raw(childEntity, child), childBefore, 'No se aplican desactivaciones ni borrados en cascada');
          }
        }

        // Solo un dependiente borrado e inactivo deja de impedir la operación.
        await alter(childEntity, child, { isActive: false, deletedAt: new Date() });
        const deletedChild = await raw(childEntity, child);
        assert.equal((await service.setActivation(idOf(parent), false)).isActive, false);
        assert.deepEqual(await raw(childEntity, child), deletedChild);
        await service.setActivation(idOf(parent), true);
        assert.deepEqual(await service[`delete${parentEntity}`](idOf(parent)), { alreadyDeleted: false });
        assert.deepEqual(await service[`delete${parentEntity}`](idOf(parent)), { alreadyDeleted: true });
        assert.equal((await service.restoreDelete(idOf(parent))).isActive, true);
        assert.deepEqual(await raw(childEntity, child), deletedChild);
      });

      await t.test(`${childEntity}.${field}: edición, estado y activación revalidan la referencia guardada`, async () => {
        const { parent, child } = await pair(relation);
        for (const state of [
          { isActive: false, deletedAt: null, statusCode: 409 },
          { isActive: false, deletedAt: new Date(), statusCode: 404 }
        ]) {
          await alter(parentEntity, parent, { isActive: state.isActive, deletedAt: state.deletedAt });
          await rejectsWithoutWrite(childEntity, child,
            () => update(childEntity, child, { status: validStatus(childEntity) }), relation, state.statusCode);
          await rejectsWithoutWrite(childEntity, child,
            () => services[childEntity].changeStatus(idOf(child), validStatus(childEntity)), relation, state.statusCode);
          await alter(childEntity, child, { isActive: false });
          await rejectsWithoutWrite(childEntity, child,
            () => services[childEntity].changeIsActive(idOf(child), true), relation, state.statusCode);
          await rejectsWithoutWrite(childEntity, child,
            () => services[childEntity].setActivation(idOf(child), true), relation, state.statusCode);
          await rejectsWithoutWrite(childEntity, child,
            () => update(childEntity, child, { isActive: true }), relation, state.statusCode);
        }
        await alter(parentEntity, parent, { isActive: true, deletedAt: null });
        assert.equal((await services[childEntity].setActivation(idOf(child), true)).isActive, true);
        assert.equal((await services[childEntity].changeStatus(idOf(child), validStatus(childEntity))).status, validStatus(childEntity));

        // La lectura con populate puede mostrar null; el ID original ausente debe seguir bloqueando una edición ajena.
        await mongoose.model(parentEntity).collection.deleteOne({ _id: idOf(parent) });
        await rejectsWithoutWrite(childEntity, child,
          () => update(childEntity, child, { status: validStatus(childEntity) }), relation, 404);
      });

      await t.test(`${childEntity}.${field}: restaurar exige padre disponible y vuelve a funcionar al recuperarlo`, async () => {
        const { parent, child } = await pair(relation);
        await services[childEntity].softDelete(idOf(child));
        await services[parentEntity].changeIsActive(idOf(parent), false);
        await rejectsWithoutWrite(childEntity, child,
          () => services[childEntity].restoreDelete(idOf(child)), relation, 409);
        await services[parentEntity].setActivation(idOf(parent), true);
        assert.equal((await services[childEntity].restoreDelete(idOf(child))).isActive, true);

        await services[childEntity].softDelete(idOf(child));
        await services[parentEntity].softDelete(idOf(parent));
        await rejectsWithoutWrite(childEntity, child,
          () => services[childEntity].restoreDelete(idOf(child)), relation, 404);
        await services[parentEntity].restoreDelete(idOf(parent));
        const restored = await services[childEntity].restoreDelete(idOf(child));
        assert.equal(restored.deletedAt, null);
        assert.equal(restored.isActive, true);
        assert.equal(String(idOf(restored[field])), String(idOf(parent)));

        await services[childEntity].softDelete(idOf(child));
        await mongoose.model(parentEntity).collection.deleteOne({ _id: idOf(parent) });
        await rejectsWithoutWrite(childEntity, child,
          () => services[childEntity].restoreDelete(idOf(child)), relation, 404);
      });
    }

    await t.test('Variante sin dependientes mantiene desactivación, restauración y borrado idempotente', async () => {
      const variant = await create('Variant');
      assert.equal((await variantService.changeIsActive(idOf(variant), false)).isActive, false);
      assert.equal((await variantService.changeIsActive(idOf(variant), true)).isActive, true);
      assert.equal((await variantService.softDelete(idOf(variant))).isActive, false);
      assert.equal((await variantService.restoreDelete(idOf(variant))).isActive, true);
      assert.deepEqual(await variantService.deleteVariant(idOf(variant)), { alreadyDeleted: false });
      assert.deepEqual(await variantService.deleteVariant(idOf(variant)), { alreadyDeleted: true });
      await assert.rejects(variantService.softDelete(idOf(variant)), { statusCode: 404 });
      for (const service of Object.values(services)) {
        await assert.rejects(service.softDelete('inválido'), { statusCode: 400 });
        await assert.rejects(service.restoreDelete('inválido'), { statusCode: 400 });
      }
    });

    await t.test('HTTP devuelve el conflicto de relación y no permite saltarlo con PATCH', async () => {
      server = app.listen(0, '127.0.0.1');
      await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
      });
      const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
      const token = await createAdminSession();
      const { parent: category, child: route } = await pair(relations[3]);
      const variant = await create('Variant', { routeId: idOf(route) });
      const request = async (method, path, expectedStatus, body) => {
        const response = await fetch(baseUrl + path, {
          method,
          headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
          body: body === undefined ? undefined : JSON.stringify(body)
        });
        const text = await response.text();
        assert.equal(response.status, expectedStatus, `${method} ${path}: ${text}`);
        return text ? JSON.parse(text) : null;
      };
      const categoryBefore = await raw('Category', category);
      for (const [method, path, body] of [
        ['DELETE', `/categories/${idOf(category)}`],
        ['PATCH', `/categories/${idOf(category)}/is-active`, { isActive: false }],
        ['PATCH', `/categories/${idOf(category)}`, { isActive: false }]
      ]) {
        const error = await request(method, path, 409, body);
        assert.equal(error.error, true);
        assert.match(error.message, /ruta|categoryId/iu);
        assert.deepEqual(await raw('Category', category), categoryBefore);
      }
      const routeBefore = await raw('Route', route);
      const conflict = await request('PATCH', `/routes/${idOf(route)}`, 409, { isActive: false });
      assert.match(conflict.message, /variante|routeId/iu);
      assert.deepEqual(await raw('Route', route), routeBefore);

      await request('DELETE', `/variants/${idOf(variant)}`, 204);
      await alter('Category', category, { isActive: false });
      const inactive = await request('PATCH', `/routes/${idOf(route)}`, 409, { description: 'No se debe guardar' });
      assert.match(inactive.message, /categoría|categoryId/iu);
      assert.deepEqual(await raw('Route', route), routeBefore);
      const detached = await request('PATCH', `/routes/${idOf(route)}`, 200, { categoryId: null, isActive: false });
      assert.equal(detached.categoryId, null);
      assert.equal(detached.isActive, false);
    });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    // Solo se elimina la base efímera creada por esta ejecución, nunca una base del proyecto.
    assert.equal(mongoose.connection.name, dbName);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
