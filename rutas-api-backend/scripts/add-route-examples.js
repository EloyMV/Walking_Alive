import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { Route } from '../src/models/Route.js';
import { Variant } from '../src/models/Variant.js';
import { Category } from '../src/models/Category.js';
import { Location } from '../src/models/Location.js';
import { Guide } from '../src/models/Guide.js';
import { User } from '../src/models/User.js';
import { routeExamples, additionalRouteExamples, buildExampleVariants } from '../src/data/routeExamples.js';
import { generateSlug } from '../src/utils/slug.util.js';

// Operación aditiva e idempotente: no borra, restaura ni reactiva registros existentes.
export async function addRouteExamples({ dryRun = false } = {}) {
  const newSlugs = new Set(additionalRouteExamples.map((example) => generateSlug(example.title)));
  const routesToCreate = [], variantsToCreate = [], variantsToComplete = [];
  for (const example of routeExamples) {
    const slug = generateSlug(example.title);
    let route = await Route.findOne({ slug }).setOptions({ includeDeleted: true });
    if (!route && !newSlugs.has(slug)) continue;
    if (!route) {
      const [category, location, guide, owner] = await Promise.all([
        Category.findOne({ slug: example.category, deletedAt: null, isActive: true, status: 'published' }),
        Location.findOne({ slug: example.location, deletedAt: null, isActive: true, status: 'published' }),
        Guide.findOne({ email: example.guide + '@walkingalive.local', deletedAt: null, isActive: true, status: 'available' }),
        User.findOne({ username: 'eloymv', deletedAt: null, isActive: true, status: 'enabled' })
          .then((user) => user || User.findOne({ email: 'admin@walkingalive.local', deletedAt: null, isActive: true, status: 'enabled' }))
      ]);
      if (!category || !location || !guide || !owner) throw new Error('Faltan referencias activas para crear: ' + example.title);
      const { category: categorySlug, location: locationSlug, guide: guideName, price, minimumAge, ...data } = example;
      route = new Route({
        ...data, slug, url_image: [example.url_image],
        categoryId: category._id, locationId: location._id, guideId: guide._id,
        createdByUserId: owner._id, location: location.name + ' (' + location.region + ')',
        status: 'programado', isActive: true,
        startAt: new Date(Date.now() + (routesToCreate.length + 2) * 86400000)
      });
      await route.validate();
      routesToCreate.push(route);
    }
    if (route.deletedAt || !route.isActive || route.status !== 'programado') continue;
    for (const data of buildExampleVariants(route, example)) {
      const existing = await Variant.findOne({ slug: data.slug });
      if (existing) {
        const updates = Object.fromEntries(['distanceKm', 'difficulty', 'durationMinutes']
          .filter((field) => existing[field] == null).map((field) => [field, data[field]]));
        if (Object.keys(updates).length) {
          existing.set(updates);
          await existing.validate();
          variantsToComplete.push({ id: existing._id, updates });
        }
      } else {
        const variant = new Variant(data);
        await variant.validate();
        variantsToCreate.push(variant);
      }
    }
  }
  const summary = { routesToCreate: routesToCreate.length, variantsToCreate: variantsToCreate.length, variantsToComplete: variantsToComplete.length };
  if (!dryRun) {
    for (const route of routesToCreate) await route.save();
    for (const variant of variantsToCreate) await variant.save();
    for (const { id, updates } of variantsToComplete) {
      for (const [field, value] of Object.entries(updates)) {
        await Variant.updateOne({ _id: id, [field]: null }, { $set: { [field]: value } }, { runValidators: true });
      }
    }
  }
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  dotenv.config();
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/rutas_db');
    const dryRun = process.argv.includes('--dry-run');
    console.log(dryRun ? 'Plan validado sin cambios:' : 'Ejemplos añadidos sin borrar datos:');
    console.log(JSON.stringify(await addRouteExamples({ dryRun }), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
