import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterAdminRoutes, ADMIN_ROUTE_DEFAULTS, compareDecimal } from '../src/utils/adminRouteFilters.js';
import { readShopFilters, shopQuery, updateShopFilters, SHOP_PAGE_DEFAULTS } from '../src/utils/shopFilters.js';
import { calendarDays, calendarDateKey, shiftCalendarMonth, validCalendarMonth } from '../src/utils/routeCalendar.js';
import { sanitizeAccessibility } from '../src/utils/accessibility.js';

const category = { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', name: 'Montaña' };
const location = { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb', name: 'Girona' };
const routes = [
  { _id: 'first', title: 'Valles y acequias de la Alpujarra', description: 'Río y montaña', categoryId: category, locationId: location, status: 'programado', isActive: true, createdAt: '2026-11-20' },
  { _id: 'second', title: 'Paseo cultural', categoryId: { _id: 'cccccccccccccccccccccccc', name: 'Cultural' }, status: 'finalizado', isActive: false, deletedAt: '2026-11-21', createdAt: '2026-11-21' },
  { _id: 'third', title: 'Bosque', categoryId: category, locationId: location, status: 'en curso', isActive: false, createdAt: '2026-11-22' }
];
const variants = [
  { routeId: { _id: 'first' }, price: { $numberDecimal: '5.00' }, currency: 'EUR' },
  { routeId: 'first', price: '50.00', currency: 'EUR' },
  { routeId: 'third', price: '25.00', currency: 'EUR', isActive: false },
  { routeId: 'first', price: '100.00', currency: 'USD' },
  { routeId: 'first', price: '999', currency: 'EUR', deletedAt: '2026-11-20' }
];
const filters = (updates = {}) => ({ ...ADMIN_ROUTE_DEFAULTS, ...updates });

test('Los filtros del dashboard combinan texto, relaciones, estado, actividad y bajas', () => {
  assert.equal(filterAdminRoutes(routes, variants, filters()).items.length, 3);
  assert.deepEqual(filterAdminRoutes(routes, variants, filters({ q: 'rio', categoryId: category._id, locationId: location._id })).items.map(item => item._id), ['first']);
  assert.deepEqual(filterAdminRoutes(routes, variants, filters({ status: 'en curso', isActive: 'false', deleted: 'present' })).items.map(item => item._id), ['third']);
  assert.deepEqual(filterAdminRoutes(routes, variants, filters({ deleted: 'deleted' })).items.map(item => item._id), ['second']);
});

test('El precio del dashboard exige una misma variante y mantiene los límites de la barra', () => {
  const result = filterAdminRoutes(routes, variants, filters({ minPrice: '20', maxPrice: '30' }));
  assert.deepEqual(result.items.map(item => item._id), ['third']);
  assert.deepEqual(result.priceRange, { min: '5.00', max: '50.00', currency: 'EUR' });
  assert.equal(compareDecimal('10.00000000000000000001', '10.00000000000000000002'), -1);
  const sorted = filterAdminRoutes(routes, variants, filters({ sort: 'price_desc' }));
  assert.deepEqual(sorted.items.map(item => item._id), ['third', 'first', 'second']);
});

test('Las vistas y filtros administrativos persisten en la URL sin llegar al endpoint público', () => {
  const next = updateShopFilters('view=calendar&month=2026-11&page=4', { q: 'río', status: 'en curso' }, { defaults: ADMIN_ROUTE_DEFAULTS });
  assert.equal(next.get('view'), 'calendar');
  assert.equal(next.get('month'), '2026-11');
  assert.equal(next.get('status'), 'en curso');
  assert.equal(next.has('page'), false);
  assert.equal(new URLSearchParams(shopQuery(readShopFilters(next, ADMIN_ROUTE_DEFAULTS))).has('view'), false);
  const list = updateShopFilters('view=list&q=bosque', { minPrice: '0' }, { defaults: SHOP_PAGE_DEFAULTS });
  assert.equal(list.get('view'), 'list');
  assert.equal(list.get('q'), 'bosque');
});

test('El calendario agrupa por día de Madrid y construye semanas completas incluso en años bisiestos', () => {
  assert.equal(calendarDateKey('2026-11-26T23:30:00Z'), '2026-11-27');
  assert.equal(calendarDateKey('fecha inválida'), '');
  assert.equal(calendarDateKey(null), '');
  const days = calendarDays('2024-02');
  assert.equal(days.length, 42);
  assert.equal(days.filter(day => day.inMonth).length, 29);
  assert.equal(days[0].key, '2024-01-29');
  assert.equal(shiftCalendarMonth('2026-12', 1), '2027-01');
  assert.equal(shiftCalendarMonth('2026-01', -1), '2025-12');
  assert.equal(validCalendarMonth('2026-13'), false);
});

test('Los ajustes de accesibilidad solo aceptan opciones válidas y un tamaño legible', () => {
  assert.deepEqual(sanitizeAccessibility({ theme: 'dark', fontScale: 1.4, vision: 'tritanopia' }), { theme: 'dark', fontScale: 1.4, vision: 'tritanopia' });
  assert.deepEqual(sanitizeAccessibility({ theme: '<script>', fontScale: -10, vision: 'unexpected' }), { theme: 'light', fontScale: 1, vision: 'standard' });
  assert.deepEqual(sanitizeAccessibility(null), { theme: 'light', fontScale: 1, vision: 'standard' });
});
