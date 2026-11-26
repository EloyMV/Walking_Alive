import { Link, useLocation } from 'react-router-dom';
import useRoutes from '../hooks/useRoutes';
import useFilters from '../hooks/useFilters';
import Search from '../components/Search';
import Select from '../components/Select';
import Pagination from '../components/Pagination';
import ViewSwitcher from '../components/ViewSwitcher';
import CatalogFilters from '../components/CatalogFilters';
import RouteCard from '../components/RouteCard';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import { SHOP_SORT_OPTIONS, SHOP_PAGE_DEFAULTS } from '../utils/shopFilters.js';
import { ROUTES } from '../routes/paths';

export default function Shop() {
  const { filters, setFilter, setFilters, setPage, clearFilters } = useFilters({ defaults: SHOP_PAGE_DEFAULTS });
  const catalog = useRoutes({ filters });
  const view = filters.view === 'list' ? 'list' : 'grid';
  const location = useLocation();
  const category = catalog.categories.find((item) => item._id === filters.categoryId);
  const title = category?.name || 'Todos los caminos';
  const total = catalog.pagination?.total ?? 0;
  const active = ['q', 'categoryId', 'locationId', 'minPrice', 'maxPrice'].filter((key) => filters[key] !== '');
  const chips = {
    q: 'Búsqueda: ' + filters.q,
    categoryId: category?.name || 'Categoría seleccionada',
    locationId: catalog.locations.find((item) => item._id === filters.locationId)?.name || 'Destino seleccionado',
    minPrice: 'Desde ' + filters.minPrice + ' ' + filters.currency, maxPrice: 'Hasta ' + filters.maxPrice + ' ' + filters.currency
  };
  return <div className="catalog-page shop-page">
    <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación"><Link to={ROUTES.home}>Inicio</Link><span aria-hidden="true">/</span><span>Explorar rutas</span>{category && <><span aria-hidden="true">/</span><span aria-current="page">{category.name}</span></>}</nav>
    <header className="shop-heading"><div><p className="eyebrow">TU PRÓXIMA AVENTURA, A TU RITMO</p><h1>{title}</h1><p className="muted">{category?.description || 'Encuentra ese lugar al que todavía no sabías que querías ir.'}</p></div><span className="shop-heading-mark" aria-hidden="true">↝</span></header>
    <Search value={filters.q} onSearch={(value) => setFilter('q', value)} busy={catalog.loading} />
    <div className="shop-layout">
      <CatalogFilters filters={filters} priceRange={catalog.priceRange} categories={catalog.categories} locations={catalog.locations} categoriesLoading={catalog.categoriesLoading} locationsLoading={catalog.locationsLoading} onChange={setFilter} onApplyRanges={setFilters} onClear={clearFilters} />
      <section className="shop-results" aria-label="Rutas disponibles" aria-busy={catalog.loading}>
        {(catalog.categoriesError || catalog.locationsError) && <ErrorState message={catalog.categoriesError || catalog.locationsError} onRetry={catalog.reload} />}
        <div className="shop-results-toolbar">
          <p role="status" aria-live="polite">{catalog.loading ? 'Buscando tu próximo camino…' : <><strong>{total}</strong> {total === 1 ? 'ruta para descubrir' : 'rutas para descubrir'}</>}</p>
          <div className="shop-sort-controls"><Select label="Ordenar por" value={filters.sort} options={SHOP_SORT_OPTIONS} onChange={(value) => setFilter('sort', value)} /><Select label="Por página" value={filters.limit} options={[6, 12, 24, 48].map((number) => ({ value: String(number), label: String(number) }))} onChange={(value) => setFilter('limit', value)} /></div>
        </div>
        <ViewSwitcher value={view} options={[{ value: 'grid', label: 'Tarjetas' }, { value: 'list', label: 'Lista' }]} onChange={(value) => setFilter('view', value, { resetPage: false })} />
        {active.length > 0 && <div className="catalog-active-filters" aria-label="Filtros aplicados">{active.map((key) => <button type="button" key={key} onClick={() => setFilter(key, '')} aria-label={'Quitar filtro ' + chips[key]}>{chips[key]} <span aria-hidden="true">×</span></button>)}</div>}
        {catalog.loading ? <Skeleton rows={4} /> : catalog.error ? <ErrorState message={catalog.error} onRetry={catalog.reload} /> : catalog.routes.length ? <>
          <div className={'catalog-product-grid' + (view === 'list' ? ' catalog-product-list' : '')}>{catalog.routes.map((route) => <RouteCard route={route} key={route._id} from={location.pathname + location.search} currency={filters.currency} />)}</div>
          <Pagination page={catalog.pagination.page} totalPages={catalog.pagination.totalPages} onPageChange={setPage} />
        </> : <div className="catalog-empty"><span className="catalog-empty-icon" aria-hidden="true">↝</span><h2>{total > 0 ? 'Esta página ya no tiene rutas' : 'Todavía no hay un camino con esos filtros'}</h2><p>{total > 0 ? 'Vuelve a la primera página para explorar los resultados.' : 'Prueba con otro destino, amplía los rangos o explora todas nuestras rutas.'}</p><button type="button" className="button" onClick={total > 0 ? () => setPage(1) : clearFilters}>{total > 0 ? 'Ir a la primera página' : 'Ver todas las rutas'}</button></div>}
      </section>
    </div>
  </div>;
}
