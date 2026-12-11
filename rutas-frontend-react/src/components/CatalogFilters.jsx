import { useState } from 'react';
import Select from './Select';
import PriceRangeFilter from './PriceRangeFilter';
import { countActiveFilters } from '../utils/shopFilters.js';

export default function CatalogFilters({ filters, priceRange, categories, locations, categoriesLoading, locationsLoading, onChange, onApplyRanges, onClear, children }) {
  const [resetVersion, setResetVersion] = useState(0);
  const activeCount = countActiveFilters(filters);
  const countLabel = activeCount + (activeCount === 1 ? ' filtro activo' : ' filtros activos');
  return <aside className="catalog-filters" aria-label="Filtros del catálogo">
    <div className="catalog-filters-heading">
      <h2>Afina tu aventura</h2>
      <span className="catalog-filter-count" role="status" title={countLabel}>
        <span className="catalog-filter-count-value" aria-hidden="true">{activeCount}</span>
        <span className="visually-hidden">{countLabel}</span>
      </span>
      <button type="button" className="catalog-text-button" onClick={() => { setResetVersion((value) => value + 1); onClear(); }}>Limpiar</button>
    </div>
    <Select label="Categoría" value={filters.categoryId} placeholder={categoriesLoading ? 'Cargando categorías…' : 'Todas las categorías'} disabled={categoriesLoading} options={categories.map((item) => ({ value: item._id, label: item.name }))} onChange={(value) => onChange('categoryId', value)} />
    <Select label="Destino" value={filters.locationId} placeholder={locationsLoading ? 'Cargando destinos…' : 'Todos los destinos'} disabled={locationsLoading} options={locations.map((item) => ({ value: item._id, label: item.name }))} onChange={(value) => onChange('locationId', value)} />
    <PriceRangeFilter key={filters.categoryId + ':' + filters.locationId + ':' + filters.q + ':' + filters.currency + ':' + resetVersion} minPrice={filters.minPrice} maxPrice={filters.maxPrice} priceRange={priceRange} currency={filters.currency} onChange={onApplyRanges} />
    {children}
  </aside>;
}
