import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { Category } from '../src/models/Category.js';
import { Location } from '../src/models/Location.js';
import { Route } from '../src/models/Route.js';
import { Variant } from '../src/models/Variant.js';
import { Guide } from '../src/models/Guide.js';
import { User } from '../src/models/User.js';
import { shopService } from '../src/services/shopService.js';

const id = (document) => String(document._id);
const forbidden = ['password', 'passwordHash', 'email', 'phone', 'roleId', 'createdByUserId', 'guideId', 'userId', 'licenseNumber', 'deletedAt', '__v'];
function assertPublic(value) {
  if (!value || typeof value !== 'object') return;
  for (const field of forbidden) assert.equal(Object.hasOwn(value, field), false, field);
  for (const child of Object.values(value)) assertPublic(child);
}

test('Shop: catálogo público, filtros, precios, variantes y permisos con MongoDB', async (t) => {
  const dbName = `rutas_shop_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 5000 });
  let server;
  try {
    await Promise.all([Category.init(), Location.init(), Route.init(), Variant.init(), Guide.init(), User.init()]);
    const hike = await Category.create({ name: 'Senderismo', slug: 'senderismo' });
    const culture = await Category.create({ name: 'Cultural', slug: 'cultural' });
    await Category.create({ name: 'Vacía', slug: 'vacia' });
    const north = await Location.create({ name: 'Norte', slug: 'norte' });
    const south = await Location.create({ name: 'Sur', slug: 'sur' });
    await Location.create({ name: 'Sin productos', slug: 'sin-productos' });
    let sequence = 0;
    const createRoute = (extra = {}) => {
      sequence++;
      return Route.create({
        title: `Ruta ${sequence}`, slug: `ruta-${sequence}`, categoryId: hike._id, locationId: north._id,
        location: 'Norte', distanceKm: 5, difficulty: 'moderada',
        createdByUserId: new mongoose.Types.ObjectId(), guideId: new mongoose.Types.ObjectId(),
        url_image: ['https://example.test/route.jpg'], ...extra
      });
    };
    const createVariant = (route, price, extra = {}) => {
      sequence++;
      return Variant.create({
        routeId: route._id, name: `Variante ${sequence}`, slug: `variante-${sequence}`,
        sku: `SHOP-${sequence}`, price, currency: 'EUR', capacity: 10,
        url_image: ['https://example.test/variant.jpg'], ...extra
      });
    };
    const first = await createRoute({ title: 'Camino (Cares) + río', description: 'Desfiladero ASTURIAS' });
    const cheap = await createVariant(first, '10.10', { distanceKm: 3, difficulty: 'fácil', durationMinutes: 60 });
    const expensive = await createVariant(first, '25.25', { distanceKm: 12, difficulty: 'difícil', durationMinutes: 180 });
    await createVariant(first, '1.25', { currency: 'USD' });
    for (const flags of [{ isActive: false }, { deletedAt: new Date() }, { status: 'unavailable' }, { capacity: 0 }]) {
      await createVariant(first, '0.01', flags);
    }
    const long = await createRoute({ distanceKm: 15, locationId: south._id, location: 'Sur' });
    await createVariant(long, '40.00'); await createVariant(long, '60.00');
    const free = await createRoute({ categoryId: culture._id, distanceKm: 8 });
    await createVariant(free, '0.00');
    const gap = await createRoute({ distanceKm: 9 });
    await createVariant(gap, '5.00'); await createVariant(gap, '50.00');
    const exact = await createRoute({ categoryId: culture._id, locationId: south._id, distanceKm: 7 });
    await createVariant(exact, '10.00000000000000000001');
    const usd = await createRoute({ distanceKm: 11 });
    await createVariant(usd, '12.50', { currency: 'USD' });
    const legacy = await createRoute({ locationId: null, location: 'Lugar textual', distanceKm: 12 });
    await createVariant(legacy, '15.00');
    const hidden = [];
    for (const flags of [{ deletedAt: new Date() }, { isActive: false }, { status: 'en curso' }, { status: 'finalizado' }, { categoryId: null }, { categoryId: new mongoose.Types.ObjectId() }, { locationId: new mongoose.Types.ObjectId() }]) {
      const route = await createRoute(flags); await createVariant(route, '1.00'); hidden.push(route);
    }
    for (const [name, flags] of [['borrada', { deletedAt: new Date() }], ['inactiva', { isActive: false }], ['borrador', { status: 'draft' }]]) {
      const category = await Category.create({ name: `Categoría ${name}`, slug: `category-${name}`, ...flags });
      const route = await createRoute({ categoryId: category._id }); await createVariant(route, '1.00'); hidden.push(route);
      const location = await Location.create({ name: `Lugar ${name}`, slug: `location-${name}`, ...flags });
      const other = await createRoute({ locationId: location._id }); await createVariant(other, '1.00'); hidden.push(other);
    }
    const noVariants = await createRoute(); hidden.push(noVariants);
    const soldOut = await createRoute(); await createVariant(soldOut, '2.00', { capacity: 0 }); hidden.push(soldOut);
    await Variant.collection.updateOne({ _id: cheap._id }, { $set: { url_image: 'https://example.test/legacy-variant.jpg' } });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const request = async (url, status = 200, method = 'GET') => {
      const response = await fetch(base + url, { method });
      const text = await response.text();
      assert.equal(response.status, status, method + ' ' + url + ': ' + text);
      const data = text ? JSON.parse(text) : null;
      assertPublic(data);
      return data;
    };
    const products = (query = '') => request('/shop/products' + query);

    await t.test('Las categorías son públicas y solo se devuelven registros publicados activos', async () => {
      const categories = await request('/shop/categories');
      assert.deepEqual(categories.map((item) => item.slug).sort(), ['cultural', 'senderismo', 'vacia']);
      assert.equal((await fetch(base + '/shop/categories', { method: 'HEAD' })).status, 200);
      await request('/categories', 401); await request('/routes', 401); await request('/users', 401); await request('/variants', 401);
      await request('/shop/products', 404, 'POST');
    });
    await t.test('Home solo publica colecciones activas y refleja desactivaciones sin exponer datos privados', async () => {
      const createGuide = async (slug, guideFlags = {}, accountFlags = {}) => {
        const user = await User.create({
          name: 'Guía', lastName: 'Prueba', email: slug + '@example.test', slug: 'user-' + slug,
          roleId: new mongoose.Types.ObjectId(), passwordHash: 'test-fixture-no-login',
          status: 'enabled', isActive: true, ...accountFlags
        });
        return Guide.create({
          userId: user._id, name: 'Guía ' + slug, slug, email: slug + '@example.test',
          licenseNumber: 'PRIVATE-' + slug, phone: '600000000', specialty: 'Senderismo',
          url_image: ['https://example.test/guide.jpg'], ...guideFlags
        });
      };
      const visible = await createGuide('visible');
      await Guide.collection.updateOne({ _id: visible._id }, { $set: { url_image: 'https://example.test/guide.jpg' } });
      await createGuide('inactivo', { isActive: false });
      await createGuide('eliminado', { deletedAt: new Date() });
      await createGuide('no-disponible', { status: 'unavailable' });
      await createGuide('cuenta-inactiva', {}, { isActive: false });
      await createGuide('cuenta-eliminada', {}, { deletedAt: new Date() });
      await createGuide('cuenta-bloqueada', {}, { status: 'blocked' });
      const orphan = await createGuide('sin-cuenta');
      await User.deleteOne({ _id: orphan.userId });
      const initial = await request('/shop/home');
      assert.deepEqual(initial.categories.map((item) => item.slug).sort(), ['cultural', 'senderismo', 'vacia']);
      assert.deepEqual(initial.locations.map((item) => item.slug).sort(), ['norte', 'sin-productos', 'sur']);
      assert.deepEqual(initial.guides.map(id), [id(visible)]);
      assert.deepEqual(initial.guides[0].url_image, ['https://example.test/guide.jpg']);
      const response = await fetch(base + '/shop/home');
      assert.equal(response.headers.get('cache-control'), 'no-store');
      await request('/shop/home?includeDeleted=true', 400);
      await request('/shop/home?isActive=false', 400);
      try {
        await Promise.all([
          Category.updateOne({ _id: hike._id }, { isActive: false }),
          Location.updateOne({ _id: north._id }, { isActive: false }),
          Guide.updateOne({ _id: visible._id }, { isActive: false })
        ]);
        const inactive = await request('/shop/home');
        assert.equal(inactive.categories.some((item) => id(item) === id(hike)), false);
        assert.equal(inactive.locations.some((item) => id(item) === id(north)), false);
        assert.deepEqual(inactive.guides, []);
        const filteredProducts = await products();
        assert.equal(filteredProducts.items.some((item) => id(item.categoryId) === id(hike) || item.locationId?._id === id(north)), false);
      } finally {
        await Promise.all([
          Category.updateOne({ _id: hike._id }, { isActive: true }),
          Location.updateOne({ _id: north._id }, { isActive: true }),
          Guide.updateOne({ _id: visible._id }, { isActive: true })
        ]);
      }
      assert.deepEqual((await request('/shop/home')).guides.map(id), [id(visible)]);
    });
    await t.test('El listado está paginado y oculta rutas y relaciones no disponibles', async () => {
      const result = await products();
      assert.equal(result.pagination.total, 6);
      assert.equal(result.pagination.page, 1);
      assert.equal(result.pagination.limit, 12);
      assert.equal(result.pagination.totalPages, 1);
      assert.equal(result.items.length, 6);
      assert.deepEqual(new Set(result.items.map(id)), new Set([first, long, free, gap, exact, legacy].map(id)));
      assert.equal(Object.hasOwn(result.items[0], 'variants'), false);
      for (const item of result.items) { assert.equal(typeof item.minPrice, 'string'); assert.equal(typeof item.maxPrice, 'string'); }
    });
    await t.test('Los filtros de categoría, ubicación y distancia se combinan y respetan los límites', async () => {
      const result = await products(`?categoryId=${hike._id}&locationId=${north._id}&minDistance=5&maxDistance=5`);
      assert.deepEqual(result.items.map(id), [id(first)]);
      assert.equal(result.items[0].categoryId.name, 'Senderismo');
      assert.equal(result.items[0].locationId.name, 'Norte');
      assert.equal((await products('?maxDistance=0')).pagination.total, 0);
      assert.equal((await products('?categoryId=' + new mongoose.Types.ObjectId())).pagination.total, 0);
      assert.equal((await products('?minDistance=100')).pagination.total, 0);
    });
    await t.test('La búsqueda es literal, ignora mayúsculas y combina filtros antes de paginar', async () => {
      const search = (q, extra = '') => products('?q=' + encodeURIComponent(q) + extra);
      assert.deepEqual((await search('Camino (Cares) + río')).items.map(id), [id(first)]);
      assert.deepEqual((await search('  asturias  ')).items.map(id), [id(first)]);
      assert.deepEqual((await search('Lugar textual')).items.map(id), [id(legacy)]);
      assert.equal((await search('.*')).pagination.total, 0);
      assert.equal((await search('asturias', '&categoryId=' + culture._id)).pagination.total, 0);
      const paged = await search('ruta', '&page=2&limit=1');
      assert.equal(paged.items.length, 1);
      assert.ok(paged.pagination.total > 1);
      await request('/shop/products?q=' + 'a'.repeat(121), 400);
      await request('/shop/products?q[$ne]=null', 400);
      await request('/shop/products?q=a&q=b', 400);
    });
    await t.test('El precio filtra UNA variante y nunca mezcla límites de dos variantes', async () => {
      assert.deepEqual((await products('?minPrice=12&maxPrice=20')).items.map(id), [id(legacy)]);
      assert.deepEqual((await products('?minPrice=25.25&maxPrice=25.25')).items.map(id), [id(first)]);
      assert.deepEqual((await products('?minPrice=0&maxPrice=0')).items.map(id), [id(free)]);
      assert.deepEqual((await products('?minPrice=10.00000000000000000001&maxPrice=10.00000000000000000001')).items.map(id), [id(exact)]);
      const result = await products('?categoryId=' + hike._id + '&maxDistance=5');
      assert.equal(result.items[0].minPrice, '10.10');
      assert.equal(result.items[0].maxPrice, '25.25');
      assert.equal(result.items[0].variantCount, 2);
    });
    await t.test('La barra de precio usa límites disponibles que no se recortan al filtrar o paginar', async () => {
      const initial = await products();
      assert.deepEqual(initial.priceRange, { min: '0.00', max: '60.00', currency: 'EUR' });
      const filtered = await products('?minPrice=25&maxPrice=41&page=1&limit=1');
      assert.deepEqual(filtered.priceRange, initial.priceRange);
      assert.ok(filtered.pagination.total > filtered.items.length);
      assert.deepEqual((await products('?currency=USD')).priceRange, { min: '1.25', max: '12.50', currency: 'USD' });
      const empty = await products('?q=texto-inexistente');
      assert.deepEqual(empty.priceRange, { min: null, max: null, currency: 'EUR' });
      const noMatches = await products('?minPrice=900');
      assert.equal(noMatches.pagination.total, 0);
      assert.deepEqual(noMatches.priceRange, initial.priceRange);
    });
    await t.test('La moneda separa los precios y las variantes', async () => {
      const result = await products('?currency=usd&sort=price_asc');
      assert.deepEqual(result.items.map(id), [id(first), id(usd)]);
      assert.equal(result.items[0].currency, 'USD');
      assert.equal(result.items[0].minPrice, '1.25');
      assert.equal(result.items[0].maxPrice, '1.25');
      const detail = await request(`/shop/products/${first._id}?currency=USD`);
      assert.equal(detail.variants.length, 1);
      assert.equal(detail.variants[0].currency, 'USD');
    });
    await t.test('Ordenar por precio es numérico y paginar mantiene total y orden estables', async () => {
      const result = await products('?sort=price_asc&page=1&limit=2');
      assert.deepEqual(result.items.map(id), [id(free), id(gap)]);
      assert.deepEqual(result.pagination, { page: 1, limit: 2, total: 6, totalPages: 3, hasNextPage: true, hasPreviousPage: false });
      const second = await products('?sort=price_asc&page=2&limit=2');
      assert.deepEqual(second.items.map(id), [id(exact), id(first)]);
      assert.equal(second.pagination.hasPreviousPage, true);
      assert.deepEqual((await products('?sort=price_desc&limit=1')).items.map(id), [id(long)]);
      assert.deepEqual((await products('?sort=distance_desc&limit=1')).items.map(id), [id(long)]);
      assert.deepEqual((await products('?page=99')).items, []);
    });
    await t.test('El detalle por ID o slug incluye solo variantes vendibles y precios exactos', async () => {
      const detail = await request('/shop/products/' + first._id);
      assert.equal(detail._id, id(first));
      assert.deepEqual(detail.variants.map(id), [id(cheap), id(expensive)]);
      assert.deepEqual(detail.variants.map((variant) => variant.price), ['10.10', '25.25']);
      assert.deepEqual(detail.variants.map((variant) => variant.distanceKm), [3, 12]);
      assert.deepEqual(detail.variants.map((variant) => variant.difficulty), ['fácil', 'difícil']);
      assert.deepEqual(detail.variants.map((variant) => variant.durationMinutes), [60, 180]);
      const inherited = await request('/shop/products/' + legacy._id);
      assert.equal(inherited.variants[0].distanceKm, legacy.distanceKm);
      assert.equal(inherited.variants[0].difficulty, legacy.difficulty);
      assert.deepEqual(detail.variants[0].url_image, ['https://example.test/legacy-variant.jpg']);
      assert.equal(detail.categoryId._id, id(hike));
      assert.equal(detail.locationId._id, id(north));
      assert.deepEqual(await request('/shop/products/slug/' + first.slug), detail);
      assert.equal((await request('/shop/products/' + legacy._id)).locationId, null);
      await request('/shop/products/' + new mongoose.Types.ObjectId(), 404);
      await request('/shop/products/slug/no-existe', 404);
      for (const route of hidden) {
        await request('/shop/products/' + route._id, 404);
        await request('/shop/products/slug/' + route.slug, 404);
      }
    });
    await t.test('Las opciones de ubicación reflejan los productos de la categoría y moneda', async () => {
      assert.deepEqual((await request('/shop/locations')).map(id).sort(), [id(north), id(south)].sort());
      assert.deepEqual((await request('/shop/locations?categoryId=' + culture._id)).map(id).sort(), [id(north), id(south)].sort());
      assert.deepEqual((await request('/shop/locations?categoryId=' + hike._id + '&currency=USD')).map(id), [id(north)]);
      assert.deepEqual(await request('/shop/locations?categoryId=' + new mongoose.Types.ObjectId()), []);
    });
    await t.test('Query strings inválidas e intentos de inyección devuelven 400', async () => {
      for (const query of [
        'categoryId=incorrecto', 'locationId[$ne]=null', 'minPrice[$gte]=0', 'minDistance=-1',
        'maxDistance=Infinity', 'minDistance=10&maxDistance=2', 'minPrice=20&maxPrice=10',
        'minPrice=10.00000000000000000002&maxPrice=10.00000000000000000001',
        'minPrice=1e3&maxPrice=20', 'minPrice=invalid&maxPrice=10', 'minPrice=0&maxPrice=Infinity',
        'minPrice=', 'page=0', 'limit=101', 'page=1&page=2', 'sort=$where', 'includeDeleted=true', 'status=finalizado', 'currency=EU'
      ]) await request('/shop/products?' + query, 400);
      await request('/shop/products/no-id', 400);
      await request('/shop/products/' + first._id + '?includeDeleted=true', 400);
      await request('/shop/categories?isActive=false', 400);
      await request('/shop/locations?categoryId[$ne]=null', 400);
      await assert.rejects(shopService.getProducts({ categoryId: { $ne: null } }));
    });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
