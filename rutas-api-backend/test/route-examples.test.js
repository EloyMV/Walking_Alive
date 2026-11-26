import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { Role } from '../src/models/Role.js';
import { User } from '../src/models/User.js';
import { Category } from '../src/models/Category.js';
import { Location } from '../src/models/Location.js';
import { Guide } from '../src/models/Guide.js';
import { Route } from '../src/models/Route.js';
import { Variant } from '../src/models/Variant.js';
import { additionalRouteExamples, routeExamples, buildExampleVariants } from '../src/data/routeExamples.js';
import { generateSlug } from '../src/utils/slug.util.js';
import { addRouteExamples } from '../scripts/add-route-examples.js';

test('Los trece ejemplos tienen variantes con distintas distancias y dificultades válidas', async () => {
  assert.equal(additionalRouteExamples.length, 5);
  assert.equal(routeExamples.length, 13);
  assert.equal(new Set(routeExamples.map((item) => generateSlug(item.title))).size, 13);
  for (const example of routeExamples) {
    const route = new Route({ ...example, location: example.location, slug: generateSlug(example.title) });
    const variants = buildExampleVariants(route, example);
    assert.equal(variants.length, 4);
    assert.ok(new Set(variants.map((variant) => variant.distanceKm)).size >= 3);
    assert.ok(new Set(variants.map((variant) => variant.difficulty)).size >= 2);
    for (const data of variants) await new Variant(data).validate();
  }
  const base = buildExampleVariants(new Route({ ...routeExamples[0], slug: 'prueba' }), routeExamples[0])[0];
  for (const extra of [{ distanceKm: 0 }, { difficulty: 'extrema' }, { durationMinutes: 1.5 }]) {
    await assert.rejects(new Variant({ ...base, ...extra }).validate(), { name: 'ValidationError' });
  }
  await new Variant({ ...base, distanceKm: null, difficulty: null, durationMinutes: null }).validate();
});

test('Añadir ejemplos conserva los datos existentes y se puede repetir sin duplicados', async () => {
  const dbName = 'rutas_examples_test_' + process.pid + '_' + Date.now();
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 5000 });
  try {
    await Promise.all([Role, User, Category, Location, Guide, Route, Variant].map((model) => model.init()));
    const role = await Role.create({ name: 'Administrador', slug: 'administrador' });
    const owner = await User.create({ roleId: role._id, name: 'Admin', lastName: 'Prueba', username: 'eloymv', email: 'admin@example.test', passwordHash: 'test-fixture', slug: 'admin-prueba' });
    for (const slug of new Set(routeExamples.map((item) => item.category))) await Category.create({ name: slug, slug });
    for (const slug of new Set(routeExamples.map((item) => item.location))) await Location.create({ name: slug, slug });
    for (const name of ['carlos', 'luna', 'oriol']) await Guide.create({ userId: owner._id, name, email: name + '@walkingalive.local', licenseNumber: name, slug: name });
    const existing = await Route.create({
      title: routeExamples[0].title, slug: generateSlug(routeExamples[0].title), location: 'Lugar propio',
      distanceKm: 15, difficulty: 'difícil', durationMinutes: 180
    });
    const data = buildExampleVariants(existing, routeExamples[0])[0];
    delete data.distanceKm; delete data.difficulty; delete data.durationMinutes;
    const original = await Variant.create({ ...data, name: 'Mi opción personalizada', price: '99.00' });
    assert.deepEqual(await addRouteExamples({ dryRun: true }), { routesToCreate: 5, variantsToCreate: 23, variantsToComplete: 1 });
    assert.equal(await Route.countDocuments(), 1);
    const summary = await addRouteExamples();
    assert.deepEqual(summary, { routesToCreate: 5, variantsToCreate: 23, variantsToComplete: 1 });
    assert.equal(await Route.countDocuments(), 6);
    const preserved = await Variant.findById(original._id);
    assert.equal(preserved.name, 'Mi opción personalizada');
    assert.equal(preserved.price.toString(), '99.00');
    assert.equal(preserved.distanceKm, 15);
    assert.equal(preserved.difficulty, 'difícil');
    const deletedAt = new Date();
    await Route.updateOne({ _id: existing._id }, { isActive: false, deletedAt });
    assert.deepEqual(await addRouteExamples(), { routesToCreate: 0, variantsToCreate: 0, variantsToComplete: 0 });
    assert.equal(await Route.countDocuments(), 6);
    const inactive = await Route.findById(existing._id).setOptions({ includeDeleted: true });
    assert.equal(inactive.isActive, false);
    assert.equal(inactive.deletedAt.getTime(), deletedAt.getTime());
  } finally {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
