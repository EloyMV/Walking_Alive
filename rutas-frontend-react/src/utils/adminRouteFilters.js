import { SHOP_DEFAULTS } from './shopFilters.js';
import { getRouteStatus } from '../features/routes/routeStatus.js';

export const ADMIN_ROUTE_DEFAULTS = {
  ...SHOP_DEFAULTS, view: 'table', status: '', isActive: '', deleted: 'all', month: ''
};
const refId = (value) => String(value?._id ?? value ?? '');
const text = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const priceString = (value) => typeof value === 'object' && value ? value.$numberDecimal ?? String(value) : String(value ?? '');

export function compareDecimal(left, right) {
  const [a, af = ''] = String(left).split('.');
  const [b, bf = ''] = String(right).split('.');
  const scale = Math.max(af.length, bf.length);
  const first = BigInt(a + af.padEnd(scale, '0'));
  const second = BigInt(b + bf.padEnd(scale, '0'));
  return first < second ? -1 : first > second ? 1 : 0;
}

export function relationOptions(routes, field) {
  const unique = new Map();
  for (const route of routes) {
    const value = route[field];
    if (value && typeof value === 'object') unique.set(value._id, value);
  }
  return [...unique.values()].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es'));
}

export function filterAdminRoutes(routes, variants, filters) {
  const byRoute = new Map();
  for (const variant of variants) {
    const price = priceString(variant.price);
    if (variant.deletedAt || variant.currency !== filters.currency || !/^\d+(\.\d+)?$/.test(price)) continue;
    const id = refId(variant.routeId);
    if (!id) continue;
    const prices = byRoute.get(id) || [];
    prices.push(price);
    byRoute.set(id, prices);
  }
  const query = text(filters.q.trim());
  const base = routes.filter((route) => {
    if (filters.categoryId && refId(route.categoryId) !== filters.categoryId) return false;
    if (filters.locationId && refId(route.locationId) !== filters.locationId) return false;
    if (filters.status && getRouteStatus(route.status) !== filters.status) return false;
    if (filters.isActive && String(!route.deletedAt && route.isActive !== false) !== filters.isActive) return false;
    if (filters.deleted === 'deleted' && !route.deletedAt) return false;
    if (filters.deleted === 'present' && route.deletedAt) return false;
    const content = [route.title, route.description, route.location, route.categoryId?.name, route.locationId?.name, route.guideId?.name].join(' ');
    return !query || text(content).includes(query);
  }).map((route) => {
    const prices = [...(byRoute.get(route._id) || [])].sort(compareDecimal);
    return { ...route, adminPrices: prices, adminMinPrice: prices[0] ?? null, adminMaxPrice: prices.at(-1) ?? null };
  });
  const prices = base.flatMap((route) => route.adminPrices).sort(compareDecimal);
  const priceRange = { min: prices[0] ?? null, max: prices.at(-1) ?? null, currency: filters.currency };
  const items = base.filter((route) => (!filters.minPrice && !filters.maxPrice) || route.adminPrices.some((price) =>
    (!filters.minPrice || compareDecimal(price, filters.minPrice) >= 0) && (!filters.maxPrice || compareDecimal(price, filters.maxPrice) <= 0)
  ));
  items.sort((a, b) => {
    if (filters.sort === 'title') return a.title.localeCompare(b.title, 'es') || a._id.localeCompare(b._id);
    if (filters.sort === 'price_asc' || filters.sort === 'price_desc') {
      if (a.adminMinPrice === null || b.adminMinPrice === null) return a.adminMinPrice === b.adminMinPrice ? a._id.localeCompare(b._id) : a.adminMinPrice === null ? 1 : -1;
      return compareDecimal(a.adminMinPrice, b.adminMinPrice) * (filters.sort === 'price_desc' ? -1 : 1) || a._id.localeCompare(b._id);
    }
    return (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0) || a._id.localeCompare(b._id);
  });
  return { items, priceRange };
}
