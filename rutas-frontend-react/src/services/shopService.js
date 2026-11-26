import { request } from './api.js';
import { shopQuery } from '../utils/shopFilters.js';

const queryPath = (path, params) => {
  const query = new URLSearchParams(params).toString();
  return path + (query ? '?' + query : '');
};
const publicRequest = (path, options = {}) => request(path, { ...options, authenticated: false });

export const shopService = {
  getHome: (options) => publicRequest('/shop/home', { ...options, cache: 'no-store' }),
  getCategories: (options) => publicRequest('/shop/categories', options),
  getLocations: ({ categoryId, currency = 'EUR' } = {}, options) => publicRequest(
    queryPath('/shop/locations', { ...(categoryId ? { categoryId } : {}), currency }), options
  ),
  getProducts: (filters, options) => {
    const query = shopQuery(filters);
    return publicRequest('/shop/products' + (query ? '?' + query : ''), options);
  },
  getProductBySlug: (slug, currency = 'EUR', options) => publicRequest(
    queryPath('/shop/products/slug/' + encodeURIComponent(slug), { currency }), options
  )
};
