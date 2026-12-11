import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { Role } from '../src/models/Role.js';
import { User } from '../src/models/User.js';
import { Category } from '../src/models/Category.js';
import { Location } from '../src/models/Location.js';
import { Guide } from '../src/models/Guide.js';
import { Route } from '../src/models/Route.js';
import { Variant } from '../src/models/Variant.js';
import { verifyPassword } from '../src/utils/password.js';

test('Los JSON de Compass cumplen los modelos actuales, sus relaciones y el login de demostración', async () => {
  const collections = [Role, User, Category, Location, Guide, Route, Variant];
  const records = new Map();
  for (const model of collections) {
    const source = await readFile(new URL(`../../mongodb_rutas_json/${model.collection.name}.json`, import.meta.url), 'utf8');
    const documents = mongoose.mongo.BSON.EJSON.parse(source);
    records.set(model.modelName, documents);
    for (const data of documents) {
      await new model(data).validate();
      if (model !== Role) assert.ok(data.url_image.length);
    }
  }
  for (const model of collections) {
    for (const data of records.get(model.modelName)) {
      for (const field of Object.values(model.schema.paths)) {
        if (field.options.ref && data[field.path] != null) {
          assert.ok(records.get(field.options.ref).some((parent) => String(parent._id) === String(data[field.path])), `${model.modelName}.${field.path}`);
        }
      }
    }
  }
  assert.equal(records.get('Route')[0].status, 'programado');
  assert.equal(records.get('Role')[0].name, 'Administrador');
  assert.equal(await verifyPassword('WalkingAliveDemo2026!', records.get('User')[0].passwordHash), true);
});
