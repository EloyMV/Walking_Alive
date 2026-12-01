import { fetchJson } from '../utils/http.js';

export function createCatalogRepository(config, fetchImpl = fetch) {
  return {
    getRoute(slug, currency) {
      const url = config.catalogApiUrl + '/shop/products/slug/' + encodeURIComponent(slug) + '?currency=' + encodeURIComponent(currency);
      return fetchJson(url, { headers: { Accept: 'application/json' }, cache: 'no-store' }, {
        fetchImpl, timeoutMs: 6000, name: 'Catálogo', code: 'CATALOG_UNAVAILABLE'
      });
    }
  };
}
