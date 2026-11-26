import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { readShopFilters, updateShopFilters, shopQuery, SHOP_DEFAULTS } from '../utils/shopFilters.js';

export default function useFilters({ defaults = SHOP_DEFAULTS } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readShopFilters(searchParams, defaults);
  useEffect(() => {
    if (!searchParams.has('minDistance') && !searchParams.has('maxDistance') && !['distance_asc', 'distance_desc'].includes(searchParams.get('sort'))) return;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('minDistance');
      next.delete('maxDistance');
      if (['distance_asc', 'distance_desc'].includes(next.get('sort'))) next.delete('sort');
      return next;
    }, { replace: true });
  }, [searchParams, setSearchParams]);

  const setFilters = useCallback((updates, { resetPage = true } = {}) => {
    setSearchParams((current) => updateShopFilters(current, updates, { resetPage, defaults }));
  }, [setSearchParams, defaults]);
  const setFilter = useCallback((name, value, options) => setFilters({ [name]: value }, options), [setFilters]);
  const setPage = useCallback((page) => {
    setFilters({ page: String(page) }, { resetPage: false });
  }, [setFilters]);
  const clearFilters = useCallback(() => {
    setSearchParams((current) => new URLSearchParams(shopQuery({
      ...defaults, ...(Object.hasOwn(defaults, 'view') ? { view: current.get('view') || defaults.view } : {}),
      ...(Object.hasOwn(defaults, 'month') ? { month: current.get('month') || '' } : {})
    }, defaults)));
  }, [setSearchParams, defaults]);
  return { filters, setFilters, setFilter, setPage, clearFilters };
}
