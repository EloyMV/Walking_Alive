import { useCallback, useEffect, useState } from 'react';
import { shopService } from '../services/shopService.js';
import { readShopFilters, shopFilterError, shopQuery } from '../utils/shopFilters.js';

// Datos públicos del catálogo. La URL (useFilters) determina búsqueda, filtros y página.
export default function useRoutes({ mode = 'shop', filters = {}, productSlug } = {}) {
  const query = shopQuery(filters);
  const normalized = readShopFilters(query);
  const { categoryId, currency } = normalized;
  const boundsKey = JSON.stringify([categoryId, normalized.locationId, normalized.q, currency]);
  const validationError = mode === 'shop' ? shopFilterError(normalized) : '';
  const [attempt, setAttempt] = useState(0);
  const [categories, setCategories] = useState({ items: [], loading: true, error: '' });
  const [home, setHome] = useState({ locations: [], guides: [] });
  const [locations, setLocations] = useState({ key: '', items: [], error: '' });
  const [result, setResult] = useState({ key: '', data: null, error: '', status: null });
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const locationKey = categoryId + ':' + currency + ':' + attempt;
  const resultKey = mode + ':' + (productSlug || '') + ':' + query + ':' + attempt;

  useEffect(() => {
    if (mode === 'details') return;
    const controller = new AbortController();
    setCategories((current) => ({ items: mode === 'home' ? [] : current.items, loading: true, error: '' }));
    if (mode === 'home') setHome({ locations: [], guides: [] });
    const pending = mode === 'home'
      ? shopService.getHome({ signal: controller.signal })
      : shopService.getCategories({ signal: controller.signal });
    pending.then((data) => {
      if (controller.signal.aborted) return;
      if (mode === 'home') setHome({ locations: data.locations, guides: data.guides });
      setCategories({ items: mode === 'home' ? data.categories : data, loading: false, error: '' });
    })
      .catch((error) => { if (!controller.signal.aborted) setCategories({ items: [], loading: false, error: error.message }); });
    return () => controller.abort();
  }, [mode, attempt]);

  useEffect(() => {
    if (mode !== 'shop' || (categoryId && !/^[a-f\d]{24}$/i.test(categoryId)) || !/^[A-Z]{3}$/.test(currency)) return;
    const controller = new AbortController();
    shopService.getLocations({ categoryId, currency }, { signal: controller.signal })
      .then((items) => { if (!controller.signal.aborted) setLocations({ key: locationKey, items, error: '' }); })
      .catch((error) => { if (!controller.signal.aborted) setLocations({ key: locationKey, items: [], error: error.message }); });
    return () => controller.abort();
  }, [mode, categoryId, currency, locationKey]);

  useEffect(() => {
    if (mode === 'home' || validationError) return;
    const controller = new AbortController();
    const pending = mode === 'details'
      ? shopService.getProductBySlug(productSlug, currency, { signal: controller.signal })
      : shopService.getProducts(readShopFilters(query), { signal: controller.signal });
    pending.then((data) => { if (!controller.signal.aborted) setResult({ key: resultKey, boundsKey, data, error: '', status: null }); })
      .catch((error) => { if (!controller.signal.aborted) setResult({ key: resultKey, data: null, error: error.message, status: error.status }); });
    return () => controller.abort();
  }, [mode, productSlug, currency, query, resultKey, validationError, boundsKey]);

  useEffect(() => {
    if (mode !== 'home') return;
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [mode, reload]);

  const current = result.key === resultKey ? result : null;
  return {
    homeLocations: home.locations, guides: home.guides,
    categories: categories.items, categoriesLoading: categories.loading, categoriesError: categories.error,
    locations: locations.key === locationKey ? locations.items : [],
    locationsLoading: mode === 'shop' && locations.key !== locationKey && !validationError,
    locationsError: locations.key === locationKey ? locations.error : '',
    priceRange: result.boundsKey === boundsKey ? result.data?.priceRange || null : null,
    routes: current?.data?.items || [], pagination: current?.data?.pagination || null,
    product: mode === 'details' ? current?.data : null,
    loading: mode === 'home' ? categories.loading : !validationError && !current,
    error: mode === 'home' ? categories.error : validationError || current?.error || '',
    errorStatus: current?.status, reload
  };
}
