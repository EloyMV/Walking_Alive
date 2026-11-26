import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Role } from './src/models/Role.js';
import { User } from './src/models/User.js';
import { Category } from './src/models/Category.js';
import { Location } from './src/models/Location.js';
import { Guide } from './src/models/Guide.js';
import { Route } from './src/models/Route.js';
import { Variant } from './src/models/Variant.js';
import { generateSlug } from './src/utils/slug.util.js';
import { routeExamples, buildExampleVariants } from './src/data/routeExamples.js';
import { hashPassword, passwordSchema } from './src/utils/password.js';

dotenv.config();

const buildSeedData = async (preservedAdmin) => {
  const seedPassword = passwordSchema.parse(process.env.SEED_PASSWORD);
  const roles = [
    { name: 'Administrador', description: 'Gestiona usuarios, rutas y contenidos' },
    { name: 'Guía', description: 'Organiza y acompaña las rutas' },
    { name: 'Cliente', description: 'Consulta rutas y sus variantes' }
  ].map((data) => new Role({ ...data, slug: generateSlug(data.name) }));
  const roleBySlug = Object.fromEntries(roles.map((role) => [role.slug, role]));

  const userData = [
    { name: 'María', lastName: 'Pérez', email: 'admin@walkingalive.local', role: 'administrador' },
    { name: 'Carlos', lastName: 'Martínez', email: 'carlos@walkingalive.local', role: 'guia' },
    { name: 'Luna', lastName: 'García', email: 'luna@walkingalive.local', role: 'guia' },
    { name: 'Oriol', lastName: 'Soler', email: 'oriol@walkingalive.local', role: 'guia' },
    { name: 'Clara', lastName: 'López', email: 'clara@walkingalive.local', role: 'cliente' },
    { name: 'Pablo', lastName: 'Ruiz', email: 'pablo@walkingalive.local', role: 'cliente' }
  ];
  const users = await Promise.all(userData.map(async ({ role, ...data }) => new User({
    ...data,
    roleId: roleBySlug[role]._id,
    slug: generateSlug(`${data.name} ${data.lastName}`),
    passwordHash: await hashPassword(seedPassword),
    phone: null,
    url_image: ['https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80']
  })));
  if (preservedAdmin) {
    // Mantener la cuenta personal y su contraseña al regenerar los ejemplos.
    users.push(new User({ ...preservedAdmin, roleId: roleBySlug.administrador._id }));
  }
  const userByEmail = Object.fromEntries(users.map((user) => [user.email, user]));

  const categories = [
    {
      name: 'Senderismo', description: 'Recorridos a pie por senderos y espacios naturales',
      url_image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'Montaña', description: 'Rutas de montaña con mayor exigencia física',
      url_image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'Cultural', description: 'Paseos por el patrimonio histórico y urbano',
      url_image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=80'
    }
  ].map((data) => new Category({ ...data, url_image: [data.url_image], slug: generateSlug(data.name) }));
  const categoryBySlug = Object.fromEntries(categories.map((category) => [category.slug, category]));

  const locations = [
    {
      name: 'Picos de Europa', city: 'Cabrales', region: 'Asturias',
      description: 'Entorno natural de la garganta del Cares',
      meetingPoint: 'Aparcamiento de Poncebos', latitude: 43.258, longitude: -4.831,
      url_image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'El Chorro', city: 'Ardales', region: 'Málaga',
      description: 'Desfiladero de los Gaitanes y sus pasarelas',
      meetingPoint: 'Acceso norte del Caminito del Rey', latitude: 36.914, longitude: -4.801,
      url_image: 'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'Sierra Nevada', city: 'Capileira', region: 'Granada',
      description: 'Paisajes de alta montaña de Sierra Nevada',
      meetingPoint: 'Centro de visitantes de Capileira', latitude: 36.961, longitude: -3.359,
      url_image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'Girona', city: 'Girona', region: 'Cataluña',
      description: 'Casco histórico y caminos naturales próximos a la ciudad',
      meetingPoint: 'Estación de tren de Girona, salida principal', latitude: 41.9794, longitude: 2.8214,
      url_image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'Barcelona', city: 'Barcelona', region: 'Cataluña',
      description: 'Parques, miradores y patrimonio de Barcelona',
      meetingPoint: 'Plaça de Catalunya, junto a la oficina de turismo', latitude: 41.3874, longitude: 2.1686,
      url_image: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=80'
    },
    {
      name: 'Albufera de Valencia', city: 'Valencia', region: 'Comunitat Valenciana',
      description: 'Senderos y paisajes del entorno de la Albufera',
      meetingPoint: 'Centro de visitantes del Racó de l’Olla', latitude: 39.334, longitude: -0.318,
      url_image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80'
    }
  ].map((data) => new Location({
    ...data, url_image: [data.url_image], country: 'España', slug: generateSlug(data.name)
  }));
  const locationBySlug = Object.fromEntries(locations.map((location) => [location.slug, location]));

  const guides = [
    {
      email: 'carlos@walkingalive.local', specialty: 'Alta montaña',
      description: 'Guía de ejemplo especializado en recorridos de montaña',
      url_image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80'
    },
    {
      email: 'luna@walkingalive.local', specialty: 'Naturaleza',
      description: 'Guía de ejemplo para senderismo y educación ambiental',
      url_image: 'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1200&q=80'
    },
    {
      email: 'oriol@walkingalive.local', specialty: 'Patrimonio cultural',
      description: 'Guía de ejemplo para paseos urbanos y rutas históricas',
      url_image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80'
    }
  ].map((data, index) => {
    const user = userByEmail[data.email];
    return new Guide({
      ...data,
      userId: user._id,
      name: `${user.name} ${user.lastName}`,
      phone: null,
      licenseNumber: `DEMO-GUIA-${String(index + 1).padStart(3, '0')}`,
      slug: `${user.slug}-guia`,
      url_image: [data.url_image]
    });
  });
  const guideByEmail = Object.fromEntries(guides.map((guide) => [guide.email, guide]));

  // Distancias, duraciones y precios orientativos para probar la aplicación.

  const now = new Date();
  const routes = routeExamples.map(({ location, category, guide, price, minimumAge, ...data }, index) => {
    const place = locationBySlug[location];
    const startAt = new Date(now);
    startAt.setUTCDate(startAt.getUTCDate() + index + 2);
    startAt.setUTCHours(8, 0, 0, 0);

    return new Route({
      ...data,
      url_image: [data.url_image],
      slug: generateSlug(data.title),
      categoryId: categoryBySlug[category]._id,
      locationId: place._id,
      // Se conserva el texto para que el frontend actual pueda mostrar la ubicación.
      location: `${place.name} (${place.region})`,
      guideId: guideByEmail[`${guide}@walkingalive.local`]._id,
      createdByUserId: userByEmail['admin@walkingalive.local']._id,
      startAt,
      status: 'programado'
    });
  });

  const variants = routes.flatMap((route, index) =>
    buildExampleVariants(route, routeExamples[index]).map((data) => new Variant(data))
  );
  // Orden de inserción: primero los documentos referenciados.
  return [
    { model: Role, documents: roles },
    { model: User, documents: users },
    { model: Category, documents: categories },
    { model: Location, documents: locations },
    { model: Guide, documents: guides },
    { model: Route, documents: routes },
    { model: Variant, documents: variants }
  ];
};

const seed = async () => {
  try {
    const dryRun = process.argv.includes('--dry-run');
    passwordSchema.parse(process.env.SEED_PASSWORD);
    let preservedAdmin;
    if (!dryRun) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/rutas_db');
      // lean conserva el hash privado para reinsertarlo sin modificarlo.
      preservedAdmin = await User.findOne({ username: 'eloymv' }).select('+passwordHash').lean();
    }
    const collections = await buildSeedData(preservedAdmin);
    // Validar todos los ejemplos y sus referencias antes de borrar ningún documento.
    const idsByModel = new Map(collections.map(({ model, documents }) => [
      model.modelName, new Set(documents.map((document) => String(document._id)))
    ]));
    for (const { model, documents } of collections) {
      for (const document of documents) {
        await document.validate();
        for (const path of Object.values(model.schema.paths)) {
          const reference = document.get(path.path);
          if (path.options.ref && reference != null && !idsByModel.get(path.options.ref)?.has(String(reference))) {
            throw new Error(`Referencia inválida: ${model.modelName}.${path.path}`);
          }
        }
      }
      for (const [fields, options] of model.schema.indexes()) {
        if (!options.unique) continue;
        const indexedFields = Object.keys(fields);
        const indexedDocuments = options.sparse
          ? documents.filter((document) => indexedFields.some((field) => document.get(field) !== undefined))
          : documents;
        const values = indexedDocuments.map((document) => JSON.stringify(indexedFields.map((field) => document.get(field))));
        if (new Set(values).size !== values.length) {
          throw new Error(`Valores duplicados en ${model.modelName}: ${Object.keys(fields).join(', ')}`);
        }
      }
    }

    const summary = Object.fromEntries(collections.map(({ model, documents }) => [model.collection.name, documents.length]));
    if (dryRun) {
      console.log('Validación correcta. No se ha conectado ni modificado MongoDB.');
      console.log(JSON.stringify(summary, null, 2));
      return;
    }

    console.log(`Sustituyendo datos en la base: ${mongoose.connection.name}`);
    // Borrar primero los documentos que dependen de otras colecciones.
    for (const { model } of [...collections].reverse()) {
      await model.deleteMany({});
    }
    for (const { model, documents } of collections) {
      await model.insertMany(documents);
    }

    console.log('Seed completado correctamente');
    console.log(JSON.stringify(summary, null, 2));
  } catch (error) {
    console.error('Error al poblar los datos de prueba:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seed();
