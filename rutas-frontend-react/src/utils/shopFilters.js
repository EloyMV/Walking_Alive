export const SHOP_DEFAULTS = {
  q: '', categoryId: '', locationId: '',
  minPrice: '', maxPrice: '', currency: 'EUR', sort: 'newest', page: '1', limit: '12'
};
export const SHOP_PAGE_DEFAULTS = { ...SHOP_DEFAULTS, view: 'grid' };
export const SHOP_SORT_OPTIONS = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'price_asc', label: 'Precio: de menor a mayor' },
  { value: 'price_desc', label: 'Precio: de mayor a menor' },
  { value: 'title', label: 'Nombre de la ruta' }
];

export function readShopFilters(search, defaults = SHOP_DEFAULTS) {
  const params = new URLSearchParams(search);
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, key === 'sort' && ['distance_asc', 'distance_desc'].includes(params.get(key)) ? fallback : params.get(key) ?? fallback]));
}

export function shopQuery(filters, defaults = SHOP_DEFAULTS) {
  const params = new URLSearchParams();
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = String(filters[key] ?? fallback).trim();
    if (value !== '' && value !== fallback) params.set(key, value);
  }
  return params.toString();
}

export function updateShopFilters(search, updates, { resetPage = true, defaults = SHOP_DEFAULTS } = {}) {
  const current = readShopFilters(search, defaults);
  const next = { ...current, ...updates };
  if (Object.hasOwn(updates, 'categoryId') && updates.categoryId !== current.categoryId && !Object.hasOwn(updates, 'locationId')) next.locationId = '';
  if (resetPage) next.page = '1';
  return new URLSearchParams(shopQuery(next, defaults));
}

function invertedDecimalRange(min, max) {
  const [a, af = ''] = min.split('.');
  const [b, bf = ''] = max.split('.');
  const scale = Math.max(af.length, bf.length);
  return BigInt(a + af.padEnd(scale, '0')) > BigInt(b + bf.padEnd(scale, '0'));
}

export function rangeError(filters) {
  for (const [key, label] of [['minPrice', 'Precio mínimo'], ['maxPrice', 'Precio máximo']]) {
    const value = filters[key];
    if (value && (!/^\d+(\.\d+)?$/.test(value) || value.length > 34 || !Number.isFinite(Number(value)))) return label + ': introduce un número no negativo, con punto decimal.';
  }
  for (const [min, max, label] of [['minPrice', 'maxPrice', 'precio']]) {
    if (filters[min] && filters[max] && invertedDecimalRange(filters[min], filters[max])) return 'El máximo de ' + label + ' debe ser igual o mayor que el mínimo.';
  }
  return '';
}

export function shopFilterError(filters) {
  if (filters.q.length > 120) return 'La búsqueda admite hasta 120 caracteres.';
  for (const key of ['categoryId', 'locationId']) {
    if (filters[key] && !/^[a-f\d]{24}$/i.test(filters[key])) return 'La categoría o la ubicación de la URL no es válida. Limpia los filtros para continuar.';
  }
  if (!/^[A-Z]{3}$/.test(filters.currency)) return 'La moneda de la URL no es válida.';
  if (!SHOP_SORT_OPTIONS.some(({ value }) => value === filters.sort)) return 'La ordenación de la URL no es válida.';
  if (!/^[1-9]\d*$/.test(filters.page) || Number(filters.page) > 100000) return 'La página de la URL no es válida.';
  if (!/^[1-9]\d*$/.test(filters.limit) || Number(filters.limit) > 100) return 'El tamaño de página de la URL no es válido.';
  return rangeError(filters);
}

export function countActiveFilters(filters) {
  const hasValue = (value) => value != null && String(value).trim() !== '';
  const fields = ['q', 'categoryId', 'locationId', 'status', 'isActive'];
  return fields.filter((key) => hasValue(filters[key])).length
    + (hasValue(filters.minPrice) || hasValue(filters.maxPrice) ? 1 : 0)
    + (hasValue(filters.deleted) && filters.deleted !== 'all' ? 1 : 0);
}
