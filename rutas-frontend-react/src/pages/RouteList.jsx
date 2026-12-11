import { useState } from 'react';
import { Link } from 'react-router-dom';
import DataTable from '../components/DataTable';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import RelationBadge from '../components/RelationBadge';
import { useAdminRoutes, useVariants } from '../hooks';
import useFilters from '../hooks/useFilters';
import Search from '../components/Search';
import Select from '../components/Select';
import Pagination from '../components/Pagination';
import CatalogFilters from '../components/CatalogFilters';
import ViewSwitcher from '../components/ViewSwitcher';
import RouteCalendar from '../components/RouteCalendar';
import AdminRouteCards from '../components/AdminRouteCards';
import { ADMIN_ROUTE_DEFAULTS, filterAdminRoutes, relationOptions } from '../utils/adminRouteFilters.js';
import { SHOP_SORT_OPTIONS, shopFilterError } from '../utils/shopFilters.js';
import { formatPrice } from '../utils/shopFormat.js';
import { ROUTES } from '../routes/paths';
import { confirmAction } from '../utils/sweetAlert';
import { getRouteStatus, ROUTE_STATUS_OPTIONS } from '../features/routes/routeStatus';

export default function RouteList() {
  const { routes, loading, error, loadRoutes, updateRoute, removeRoute, changeRouteActivation, changeRouteStatus, restoreRoute } = useAdminRoutes();
  const [actionError, setActionError] = useState('');
  const [pendingRoutes, setPendingRoutes] = useState({});
  const { filters, setFilter, setFilters, setPage, clearFilters } = useFilters({ defaults: ADMIN_ROUTE_DEFAULTS });
  const variantCollection = useVariants();
  const filteringLoading = loading || variantCollection.loading;
  const filterError = shopFilterError(filters) ||
    (!['', 'true', 'false'].includes(filters.isActive) ? 'Disponibilidad inválida.' : '') ||
    (!['all', 'present', 'deleted'].includes(filters.deleted) ? 'Filtro de bajas inválido.' : '') ||
    (filters.status && !ROUTE_STATUS_OPTIONS.some((option) => option.value === filters.status) ? 'Estado inválido.' : '');
  const filtered = filterError ? { items: [], priceRange: null } : filterAdminRoutes(routes, variantCollection.items, filters);
  const page = Number(filters.page), limit = Number(filters.limit);
  const totalPages = Math.ceil(filtered.items.length / limit);
  const pageRows = filtered.items.slice((page - 1) * limit, page * limit);
  const view = ['table', 'grid', 'list', 'calendar'].includes(filters.view) ? filters.view : 'table';
  const categories = relationOptions(routes, 'categoryId');
  const locations = relationOptions(routes.filter((route) => !filters.categoryId || route.categoryId?._id === filters.categoryId), 'locationId');
  const liveRoutes = routes.filter((route) => !route.deletedAt);
  const statistics = [
    { label: 'Rutas en el mapa', value: routes.length },
    { label: 'Disponibles', value: liveRoutes.filter((route) => route.isActive !== false).length },
    { label: 'En curso', value: liveRoutes.filter((route) => getRouteStatus(route.status) === 'en curso').length },
    { label: 'Eliminadas', value: routes.length - liveRoutes.length }
  ];

  async function performAction(route, action, fallbackMessage) {
    if (pendingRoutes[route._id]) return;
    setActionError('');
    setPendingRoutes((current) => ({ ...current, [route._id]: true }));
    try {
      await action();
    } catch (err) {
      setActionError(err.message || fallbackMessage);
    } finally {
      setPendingRoutes((current) => {
        const next = { ...current };
        delete next[route._id];
        return next;
      });
    }
  }

  async function remove(route) {
    const confirmed = await confirmAction({
      title: '¿Eliminar la ruta mediante borrado lógico?',
      text: `“${route.title}” quedará deshabilitada. Podrás restaurarla desde este listado.`,
      confirmButtonText: 'Eliminar (borrado lógico)'
    });
    if (!confirmed) return;
    await performAction(route, () => removeRoute(route._id), 'No se pudo eliminar la ruta mediante borrado lógico.');
  }

  const columns = [
    {
      key: 'title',
      label: 'Ruta',
      render: (route) => (
        <>
          {Array.isArray(route.url_image) && route.url_image[0] && <img className="entity-list-thumbnail" src={route.url_image[0]} alt={`Imagen de ${route.title}`} loading="lazy" />}
          <strong>{route.title}</strong>
          {route.description && <p className="route-description admin-list-description" title={route.description}>{route.description}</p>}
        </>
      )
    },
    {
      key: 'relations',
      label: 'Relaciones',
      render: (route) => <div className="relation-summary">
        <div><span className="relation-caption">Categoría</span><RelationBadge value={route.categoryId} /></div>
        <div><span className="relation-caption">Ubicación</span><RelationBadge value={route.locationId} fallback={route.location} /></div>
        <div><span className="relation-caption">Guía</span><RelationBadge value={route.guideId} /></div>
        <div><span className="relation-caption">Creado por</span><RelationBadge value={route.createdByUserId} /></div>
      </div>
    },
    { key: 'price', label: 'Precio', render: (route) => <span className="admin-list-price">{route.adminMinPrice == null ? 'Sin precio' : 'Desde ' + formatPrice(route.adminMinPrice, filters.currency)}</span> },
    { key: 'distanceKm', label: 'Distancia', render: (route) => `${route.distanceKm} km` },
    {
      key: 'difficulty',
      label: 'Dificultad',
      render: (route) => (
        <select
          className="route-difficulty"
          data-difficulty={route.difficulty}
          aria-label={`Dificultad de ${route.title}`}
          value={route.difficulty}
          disabled={Boolean(route.deletedAt || pendingRoutes[route._id])}
          onChange={(event) => {
            const difficulty = event.target.value;
            performAction(route, () => updateRoute(route._id, { difficulty }), 'No se pudo cambiar la dificultad de la ruta.');
          }}
        >
          <option value="fácil">Fácil</option>
          <option value="moderada">Moderada</option>
          <option value="difícil">Difícil</option>
        </select>
      )
    },
    {
      key: 'status',
      label: 'Estado',
      render: (route) => {
        const status = getRouteStatus(route.status);
        return (
          <>
            <select
              className={`route-status status-${status.replace(' ', '-')}`}
              aria-label={`Estado de ${route.title}`}
              value={status}
              disabled={Boolean(route.deletedAt || pendingRoutes[route._id])}
              onChange={(event) => {
                const nextStatus = event.target.value;
                performAction(route, () => changeRouteStatus(route._id, nextStatus), 'No se pudo cambiar el estado de la ruta.');
              }}
            >
              {ROUTE_STATUS_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
            {route.deletedAt && <span className="route-deleted-label">Eliminada · borrado lógico</span>}
          </>
        );
      }
    },
    {
      key: 'isActive',
      label: 'Disponibilidad',
      render: (route) => {
        const available = !route.deletedAt && route.isActive !== false;
        return (
          <label className={`availability-control ${available ? 'is-available' : 'is-unavailable'}`}>
            <input
              type="checkbox"
              role="switch"
              aria-label={`Disponibilidad de ${route.title}`}
              aria-checked={available}
              checked={available}
              disabled={Boolean(route.deletedAt || pendingRoutes[route._id])}
              onChange={(event) => {
                const isActive = event.target.checked;
                performAction(route, () => changeRouteActivation(route._id, isActive), 'No se pudo cambiar la disponibilidad de la ruta.');
              }}
            />
            <span className="availability-switch" aria-hidden="true" />
            <span>{available ? 'Disponible' : 'No disponible'}</span>
          </label>
        );
      }
    },
    {
      key: 'actions',
      label: 'Acciones',
      render: (route) => {
        const pending = Boolean(pendingRoutes[route._id]);
        if (route.deletedAt) {
          return (
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={pending}
              onClick={() => performAction(route, () => restoreRoute(route._id), 'No se pudo restaurar la ruta.')}
            >
              {pending ? 'Restaurando…' : 'Restaurar'}
            </button>
          );
        }
        return (
          <div className="card-actions">
            {pending ? <span className="button button-ghost button-small" aria-disabled="true">Editar</span> : (
              <Link className="button button-ghost button-small" to={ROUTES.routeEdit(route._id)}>Editar</Link>
            )}
            <button type="button" className="button button-danger button-small" disabled={pending} onClick={() => remove(route)}>Eliminar (borrado lógico)</button>
            {pending && <small role="status">Guardando…</small>}
          </div>
        );
      }
    }
  ];

  const tableGroups = [
    { key: 'title', label: 'Ruta', columns: ['title'] },
    { key: 'information', label: 'Información', columns: ['relations', 'price', 'distanceKm'] },
    { key: 'management', label: 'Gestión', columns: ['difficulty', 'status', 'isActive'] },
    { key: 'actions', label: 'Acciones', columns: ['actions'] }
  ];

  return (
    <section className="admin-routes-dashboard">
      <div className="page-header routes-hero">
        <div><p className="eyebrow">CUADERNO DE RUTAS</p><h1>Organiza el próximo camino.</h1><p className="muted">Busca, filtra y planifica tus rutas desde un mismo lugar.</p></div>
        <Link className="button" to={ROUTES.routeNew}>+ Crear ruta</Link>
      </div>
      <div className="route-stats" aria-label="Resumen de rutas">
        {statistics.map(({ label, value }) => <div className="route-stat" key={label}><small>{label}</small><strong>{loading ? '—' : value}</strong></div>)}
      </div>
      <Search value={filters.q} onSearch={(value) => setFilter('q', value)} busy={filteringLoading} />
      <div className="admin-dashboard-layout">
        <CatalogFilters filters={filters} priceRange={filtered.priceRange} categories={categories} locations={locations} categoriesLoading={loading} locationsLoading={loading} onChange={setFilter} onApplyRanges={setFilters} onClear={clearFilters}>
          <div className="admin-extra-filters">
            <Select label="Estado" value={filters.status} placeholder="Todos los estados" options={ROUTE_STATUS_OPTIONS} onChange={(value) => setFilter('status', value)} />
            <Select label="Disponibilidad" value={filters.isActive} placeholder="Todas" options={[{ value: 'true', label: 'Disponible' }, { value: 'false', label: 'No disponible' }]} onChange={(value) => setFilter('isActive', value)} />
            <Select label="Borrado lógico" value={filters.deleted} options={[{ value: 'all', label: 'Todas las rutas' }, { value: 'present', label: 'Sin eliminar' }, { value: 'deleted', label: 'Eliminadas' }]} onChange={(value) => setFilter('deleted', value)} />
          </div>
        </CatalogFilters>
        <div className="admin-dashboard-results">
          <div className="shop-results-toolbar">
            <p role="status" aria-live="polite">{filteringLoading ? 'Cargando rutas…' : <><strong>{filtered.items.length}</strong> rutas encontradas</>}</p>
            <div className="shop-sort-controls"><Select label="Ordenar por" value={filters.sort} options={SHOP_SORT_OPTIONS} onChange={(value) => setFilter('sort', value)} /><Select label="Por página" value={filters.limit} options={[6, 12, 24, 48].map((value) => ({ value: String(value), label: String(value) }))} onChange={(value) => setFilter('limit', value)} /></div>
          </div>
          <ViewSwitcher value={view} options={[{ value: 'table', label: 'Tabla' }, { value: 'grid', label: 'Tarjetas' }, { value: 'list', label: 'Lista' }, { value: 'calendar', label: 'Calendario' }]} onChange={(value) => setFilter('view', value, { resetPage: false })} />
          {error && <ErrorState message={error} onRetry={loadRoutes} />}
          {variantCollection.error && <ErrorState message={variantCollection.error} onRetry={variantCollection.reload} />}
          {actionError && <ErrorState message={actionError} />}
          {filterError && <ErrorState message={filterError} action={<button className="button button-ghost" onClick={clearFilters}>Limpiar filtros</button>} />}
          {filteringLoading ? <Skeleton rows={5} /> : !error && !filterError && (
            view === 'calendar' ? <RouteCalendar routes={filtered.items} month={filters.month} onMonthChange={(month) => setFilter('month', month, { resetPage: false })} /> :
            pageRows.length ? <>
              {view === 'table' ? <DataTable rows={pageRows} columns={columns} columnGroups={tableGroups} rowKey="_id" rowClassName={(route) => route.deletedAt ? 'route-row-deleted' : ''} /> : <AdminRouteCards rows={pageRows} columns={columns} view={view} currency={filters.currency} />}
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </> : <div className="catalog-empty"><h2>{filtered.items.length ? 'Esta página no tiene resultados' : 'No hay rutas con estos filtros'}</h2><p>Las rutas eliminadas se conservan y se pueden restaurar.</p><button type="button" className="button" onClick={filtered.items.length ? () => setPage(1) : clearFilters}>{filtered.items.length ? 'Volver a la primera página' : 'Limpiar filtros'}</button></div>
          )}
        </div>
      </div>
    </section>
  );
}
