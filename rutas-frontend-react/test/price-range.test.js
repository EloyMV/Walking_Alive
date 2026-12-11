import assert from 'node:assert/strict';
import { test } from 'node:test';
import { priceSliderBounds, sliderPriceChange } from '../src/utils/priceRange.js';
import { readShopFilters, shopQuery } from '../src/utils/shopFilters.js';
import { entityConfigs } from '../src/features/entities/entityConfigs.js';
import { createEntitySchema, getEntityDefaultValues } from '../src/features/entities/entitySchema.js';

test('La barra admite precios gratuitos, céntimos y catálogos vacíos o de precio único', () => {
  assert.deepEqual(priceSliderBounds({ min: '0.00', max: '65.25' }), { min: 0, max: 65.25, disabled: false });
  assert.equal(priceSliderBounds({ min: '15', max: '15' }).disabled, true);
  assert.equal(priceSliderBounds({ min: null, max: null }).disabled, true);
  assert.equal(priceSliderBounds(null).disabled, true);
});

test('Los extremos de precio no se cruzan y en los límites se retira el filtro', () => {
  const bounds = { min: 0, max: 100 };
  const prices = { minPrice: '20', maxPrice: '60' };
  assert.deepEqual(sliderPriceChange('min', 90, prices, bounds), { minPrice: '60', maxPrice: '60' });
  assert.deepEqual(sliderPriceChange('max', 5, prices, bounds), { minPrice: '20', maxPrice: '20' });
  assert.equal(sliderPriceChange('min', 0, prices, bounds).minPrice, '');
  assert.equal(sliderPriceChange('max', 100, prices, bounds).maxPrice, '');
  assert.equal(sliderPriceChange('min', 20.25, prices, bounds).minPrice, '20.25');
});

test('Los enlaces antiguos no mantienen filtros u ordenaciones ocultos por kilómetros', () => {
  const filters = readShopFilters('minDistance=5&maxDistance=10&sort=distance_asc&minPrice=0');
  assert.equal(filters.sort, 'newest');
  assert.equal(shopQuery(filters), 'minPrice=0');
  assert.equal(Object.hasOwn(filters, 'minDistance'), false);
});

test('La administración admite métricas por variante y permite volver a heredar las de la ruta', () => {
  const config = entityConfigs.find((item) => item.key === 'variants');
  const defaults = getEntityDefaultValues(config);
  const payload = { ...defaults, routeId: 'aaaaaaaaaaaaaaaaaaaaaaaa', name: 'Recorrido corto', sku: 'TEST-SHORT', price: '12.50', capacity: '8', distanceKm: '3.5', difficulty: 'fácil', durationMinutes: '75' };
  const result = createEntitySchema(config).parse(payload);
  assert.equal(result.distanceKm, 3.5);
  assert.equal(result.difficulty, 'fácil');
  assert.equal(result.durationMinutes, 75);
  const inherited = createEntitySchema(config).parse({ ...payload, distanceKm: '', difficulty: '', durationMinutes: '' });
  assert.equal(inherited.distanceKm, null);
  assert.equal(inherited.difficulty, null);
  assert.equal(inherited.durationMinutes, null);
  assert.equal(createEntitySchema(config).safeParse({ ...payload, distanceKm: '0' }).success, false);
});

test('Los límites se alinean a cuartos de euro sin excluir precios con otros céntimos', () => {
  assert.deepEqual(priceSliderBounds({ min: '14.99', max: '65.17' }), { min: 14.75, max: 65.25, disabled: false });
  assert.deepEqual(priceSliderBounds({ min: '14.99', max: '14.99' }), { min: 14.99, max: 14.99, disabled: true });
  assert.equal(priceSliderBounds({ min: '15.20', max: '15.10' }).disabled, true);
});
