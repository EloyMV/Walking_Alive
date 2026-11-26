import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swaggerDocument } from '../src/config/swagger.js';
import { shopCategoriesQuery, shopCurrencyQuery, shopLocationsQuery, shopProductsQuery } from '../src/validators/shopSchemas.js';

test('Shop: normaliza query params y aplica límites de paginación', () => {
  assert.deepEqual(shopProductsQuery.parse({}), { currency: 'EUR', page: 1, limit: 12, sort: 'newest' });
  const parsed = shopProductsQuery.parse({ minDistance: ' 2.5 ', maxDistance: '20', minPrice: '0', maxPrice: '12.50', currency: ' usd ', page: '2', limit: '5', sort: 'price_asc' });
  assert.equal(parsed.minDistance, 2.5);
  assert.equal(parsed.maxDistance, 20);
  assert.equal(parsed.minPrice, '0');
  assert.equal(parsed.maxPrice, '12.50');
  assert.equal(parsed.currency, 'USD');
  assert.equal(parsed.page, 2);
  assert.equal(parsed.limit, 5);
});

test('Shop: rechaza límites invertidos incluso con precios de alta precisión', () => {
  for (const query of [
    { minDistance: '10', maxDistance: '2' },
    { minPrice: '20', maxPrice: '10' },
    { minPrice: '10.00000000000000000002', maxPrice: '10.00000000000000000001' }
  ]) assert.equal(shopProductsQuery.safeParse(query).success, false);
  assert.equal(shopProductsQuery.safeParse({ minPrice: '00010.000', maxPrice: '10' }).success, true);
});

test('Shop: no admite objetos de MongoDB, arrays ni opciones administrativas', () => {
  for (const query of [
    { categoryId: { $ne: null } }, { locationId: 'incorrecto' }, { minPrice: { $gte: '0' } },
    { page: ['1', '2'] }, { limit: '101' }, { page: '100001' }, { page: '0' },
    { minDistance: '' }, { maxDistance: 'Infinity' }, { minPrice: '-1' }, { maxPrice: '1e3' },
    { minPrice: '1e3', maxPrice: '20' }, { minPrice: 'invalid', maxPrice: '10' },
    { minPrice: '0', maxPrice: 'Infinity' }, { currency: 'EU' }, { sort: '$where' }, { includeDeleted: 'true' }, { status: 'draft' },
    { isActive: 'false' }, { $where: 'true' }
  ]) assert.equal(shopProductsQuery.safeParse(query).success, false, JSON.stringify(query));
  assert.equal(shopCategoriesQuery.safeParse({ includeDeleted: 'true' }).success, false);
  assert.equal(shopCurrencyQuery.safeParse({ role: 'administrador' }).success, false);
  assert.equal(shopLocationsQuery.safeParse({ categoryId: ['id'] }).success, false);
});

test('Shop: Swagger publica el catalogo sin exigir JWT y mantiene privados los CRUD', () => {
  for (const endpoint of ['/shop/home', '/shop/categories', '/shop/locations', '/shop/products', '/shop/products/{id}', '/shop/products/slug/{slug}']) {
    assert.deepEqual(swaggerDocument.paths[endpoint].get.security, []);
  }
  assert.deepEqual(swaggerDocument.security, [{ bearerAuth: [] }]);
  assert.equal(swaggerDocument.paths['/routes'].get.security, undefined);
  for (const schema of ['ShopHome', 'ShopGuide', 'ShopCategory', 'ShopLocation', 'ShopVariant', 'ShopProduct', 'ShopProductDetail', 'ShopProductList']) {
    assert.ok(swaggerDocument.components.schemas[schema]);
  }
});
