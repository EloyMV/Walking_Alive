import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readShopFilters, shopQuery, updateShopFilters, rangeError, shopFilterError } from '../src/utils/shopFilters.js';
import { shopService } from '../src/services/shopService.js';
import { getAccessToken, setAccessToken } from '../src/utils/authSession.js';

test('Los filtros se restauran desde la URL y omiten valores por defecto y parámetros ajenos', () => {
  const filters = readShopFilters('?q=Cares+%26+r%C3%ADo&minPrice=0&maxDistance=12.5&page=3&includeDeleted=true');
  assert.equal(filters.q, 'Cares & río');
  assert.equal(filters.minPrice, '0');
  assert.equal(Object.hasOwn(filters, 'maxDistance'), false);
  assert.equal(filters.currency, 'EUR');
  assert.equal(filters.limit, '12');
  assert.equal(shopQuery(filters), 'q=Cares+%26+r%C3%ADo&minPrice=0&page=3');
  assert.equal(shopQuery(readShopFilters('')), '');
  assert.equal(shopFilterError(filters), '');
});

test('Cambiar categoría limpia el destino y vuelve a la primera página sin perder la búsqueda', () => {
  const params = new URLSearchParams('q=montaña&categoryId=old&locationId=north&page=5&minPrice=0');
  const next = updateShopFilters(params, { categoryId: 'new' });
  assert.equal(next.get('categoryId'), 'new');
  assert.equal(next.get('locationId'), null);
  assert.equal(next.get('page'), null);
  assert.equal(next.get('minPrice'), '0');
  assert.equal(next.get('q'), 'montaña');
  assert.equal(params.get('page'), '5');
});

test('Paginar conserva búsqueda, orden y filtros; cambiar otro filtro reinicia la página', () => {
  const search = 'q=Cares&minDistance=2&maxPrice=30&sort=price_asc&page=2';
  const paged = updateShopFilters(search, { page: '3' }, { resetPage: false });
  assert.equal(paged.get('page'), '3');
  assert.equal(paged.get('q'), 'Cares');
  assert.equal(paged.get('sort'), 'price_asc');
  assert.equal(paged.has('minDistance'), false);
  assert.equal(paged.get('maxPrice'), '30');
  assert.equal(updateShopFilters(paged, { q: 'Girona' }).has('page'), false);
  assert.equal(updateShopFilters(paged, { minPrice: '0' }).has('page'), false);
});

test('Los rangos admiten cero y decimales exactos y detectan límites invertidos o inválidos', () => {
  assert.equal(rangeError({ minPrice: '0', maxPrice: '0' }), '');
  assert.equal(rangeError({ minPrice: '10.00000000000000000001', maxPrice: '10.00000000000000000002' }), '');
  assert.match(rangeError({ minPrice: '10.00000000000000000002', maxPrice: '10.00000000000000000001' }), /máximo/);
  for (const query of ['minPrice=-1', 'minPrice=1e3', 'maxPrice=Infinity', 'minPrice=12&maxPrice=2', 'categoryId=bad', 'page=0', 'limit=101', 'sort=bad', 'currency=EU']) {
    assert.notEqual(shopFilterError(readShopFilters(query)), '', query);
  }
});

test('El servicio Shop usa endpoints públicos, codifica la búsqueda y propaga cancelaciones', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push({ url, options }); return Response.json({ items: [] }); });
  setAccessToken('private-admin-session');
  try {
    const controller = new AbortController();
    await shopService.getProducts(readShopFilters('q=Cares+%26+r%C3%ADo&minPrice=0&page=2'), { signal: controller.signal });
    await shopService.getLocations({ categoryId: 'abc', currency: 'USD' });
    await shopService.getCategories();
    await shopService.getProductBySlug('sendero/with slash', 'USD');
    const products = new URL(calls[0].url);
    assert.equal(products.pathname, '/api/shop/products');
    assert.equal(products.searchParams.get('q'), 'Cares & río');
    assert.equal(products.searchParams.get('minPrice'), '0');
    assert.equal(products.searchParams.get('page'), '2');
    assert.equal(calls[0].options.signal, controller.signal);
    assert.match(calls[1].url, /\/shop\/locations\?categoryId=abc&currency=USD$/);
    assert.match(calls[2].url, /\/shop\/categories$/);
    assert.match(calls[3].url, /\/shop\/products\/slug\/sendero%2Fwith%20slash\?currency=USD$/);
    for (const call of calls) assert.equal(call.options.headers.get('Authorization'), null);
  } finally { setAccessToken(null); }
});

test('Un error del catálogo público no cierra la sesión privada', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'No disponible' }, { status: 401 }));
  setAccessToken('private-admin-session');
  try {
    await assert.rejects(shopService.getCategories(), { status: 401 });
    assert.equal(getAccessToken(), 'private-admin-session');
  } finally { setAccessToken(null); }
});

test('Home recupera categorías, ubicaciones y guías públicamente y sin caché obsoleta', async (t) => {
  const signal = new AbortController().signal;
  const data = { categories: [{ _id: 'category' }], locations: [{ _id: 'location' }], guides: [{ _id: 'guide', name: 'Guía visible' }] };
  let call;
  t.mock.method(globalThis, 'fetch', async (url, options) => { call = { url, options }; return Response.json(data); });
  setAccessToken('private-session');
  try {
    assert.deepEqual(await shopService.getHome({ signal }), data);
    assert.match(call.url, /\/api\/shop\/home$/);
    assert.equal(call.options.headers.get('Authorization'), null);
    assert.equal(call.options.cache, 'no-store');
    assert.equal(call.options.signal, signal);
    assert.equal(getAccessToken(), 'private-session');
  } finally { setAccessToken(null); }
});
