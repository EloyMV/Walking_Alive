import { SHOP_SORTS } from '../validators/shopSchemas.js';

export function addShopDocumentation(document) {
  const id = { type: 'string', pattern: '^[a-fA-F0-9]{24}$' };
  const ref = (name) => ({ $ref: '#/components/schemas/' + name });
  const array = (name) => ({ type: 'array', items: ref(name) });
  const properties = (input, names) => Object.fromEntries(names.map((name) => [
    name, document.components.schemas[input + 'Input'].properties[name]
  ]));
  const publicSchema = (input, names, extra = {}) => ({
    type: 'object',
    properties: { _id: id, slug: { type: 'string' }, ...properties(input, names), ...extra }
  });
  const money = { type: 'string', description: 'Importe decimal exacto, sin conversión a coma flotante.', example: '25.50' };
  document.components.schemas.ShopCategory = publicSchema('Category', ['name', 'description', 'url_image']);
  document.components.schemas.ShopLocation = publicSchema('Location', [
    'name', 'description', 'city', 'region', 'country', 'meetingPoint', 'latitude', 'longitude', 'url_image'
  ]);
  document.components.schemas.ShopGuide = publicSchema('Guide', ['name', 'description', 'specialty', 'url_image']);
  document.components.schemas.ShopHome = {
    type: 'object', required: ['categories', 'locations', 'guides'],
    properties: { categories: array('ShopCategory'), locations: array('ShopLocation'), guides: array('ShopGuide') }
  };
  document.components.schemas.ShopVariant = publicSchema('Variant', [
    'name', 'description', 'sku', 'currency', 'capacity', 'distanceKm', 'difficulty', 'durationMinutes', 'minimumAge', 'includesTransport', 'url_image'
  ], { price: money });
  document.components.schemas.ShopProduct = publicSchema('Route', [
    'title', 'description', 'location', 'distanceKm', 'difficulty', 'durationMinutes', 'startAt', 'status', 'url_image'
  ], {
    categoryId: ref('ShopCategory'),
    locationId: { allOf: [ref('ShopLocation')], nullable: true },
    minPrice: money, maxPrice: money,
    currency: { type: 'string', example: 'EUR' }, variantCount: { type: 'integer', minimum: 1 }
  });
  document.components.schemas.ShopProductDetail = { allOf: [
    ref('ShopProduct'),
    { type: 'object', properties: {
      ...properties('Route', ['recommendedEquipment', 'minParticipants', 'maxParticipants']),
      variants: array('ShopVariant')
    } }
  ] };
  document.components.schemas.ShopProductList = {
    type: 'object', required: ['items', 'pagination'],
    properties: {
      items: array('ShopProduct'),
      priceRange: { type: 'object', properties: { min: { ...money, nullable: true }, max: { ...money, nullable: true }, currency: { type: 'string' } } },
      pagination: { type: 'object', properties: {
        page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' },
        totalPages: { type: 'integer' }, hasNextPage: { type: 'boolean' }, hasPreviousPage: { type: 'boolean' }
      } }
    }
  };
  const parameter = (name, schema, description) => ({ name, in: 'query', schema, ...(description ? { description } : {}) });
  const categoryParameter = parameter('categoryId', id, 'ID de una categoría publicada.');
  const currencyParameter = parameter('currency', { type: 'string', pattern: '^[A-Z]{3}$', default: 'EUR' }, 'Moneda de las variantes; no se comparan monedas distintas.');
  const endpoint = (summary, schema, parameters = [], detail = false) => ({
    get: {
      tags: ['shop'], summary, security: [], parameters,
      responses: {
        200: { description: 'Catálogo público sin campos privados.', content: { 'application/json': { schema } } },
        400: { description: 'Query params o identificador inválidos; filtros desconocidos o rangos invertidos.' },
        ...(detail ? { 404: { description: 'El producto no existe o no está disponible para el catálogo.' } } : {})
      }
    }
  });
  Object.assign(document.paths, {
    '/shop/home': endpoint('Categorías y ubicaciones publicadas activas y guías disponibles activos para Home', ref('ShopHome')),
    '/shop/categories': endpoint('Categorías publicadas para la página principal', array('ShopCategory')),
    '/shop/locations': endpoint('Ubicaciones con productos disponibles para los filtros', array('ShopLocation'), [categoryParameter, currencyParameter]),
    '/shop/products': endpoint('Productos filtrados, ordenados y paginados', ref('ShopProductList'), [
      parameter('q', { type: 'string', minLength: 1, maxLength: 120 }, 'Búsqueda literal por título, descripción o ubicación, sin distinguir mayúsculas.'),
      categoryParameter, parameter('locationId', id),
      parameter('minDistance', { type: 'number', minimum: 0 }, 'Distancia mínima en kilómetros, incluida.'),
      parameter('maxDistance', { type: 'number', minimum: 0 }, 'Distancia máxima en kilómetros, incluida.'),
      parameter('minPrice', { type: 'string', maxLength: 34, pattern: '^\\d+(\\.\\d+)?$' }, 'Al menos una misma variante disponible debe cumplir ambos límites de precio.'),
      parameter('maxPrice', { type: 'string', maxLength: 34, pattern: '^\\d+(\\.\\d+)?$' }),
      currencyParameter,
      parameter('page', { type: 'integer', minimum: 1, maximum: 100000, default: 1 }),
      parameter('limit', { type: 'integer', minimum: 1, maximum: 100, default: 12 }),
      parameter('sort', { type: 'string', enum: SHOP_SORTS, default: 'newest' })
    ]),
    '/shop/products/{id}': endpoint('Detalle del producto con sus variantes disponibles', ref('ShopProductDetail'), [
      { name: 'id', in: 'path', required: true, schema: id }, currencyParameter
    ], true),
    '/shop/products/slug/{slug}': endpoint('Detalle público del producto por slug', ref('ShopProductDetail'), [
      { name: 'slug', in: 'path', required: true, schema: { type: 'string', minLength: 1, maxLength: 300 } }, currencyParameter
    ], true)
  });
}
