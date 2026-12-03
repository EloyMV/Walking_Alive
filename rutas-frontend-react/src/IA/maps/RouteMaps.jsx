import { lazy, Suspense, useState } from 'react';
import useMaps from './useMaps';
import { routeAccess, TRAVEL_MODES } from './maps.js';
import Select from '../../components/Select';
import ErrorState from '../../components/ErrorState';
import './RouteMaps.css';

const RouteMap = lazy(() => import('./RouteMap'));

function MapsContent({ product, variantId, currency }) {
  const [travelMode, setTravelMode] = useState('driving');
  const { data, loading, error, consult, reset } = useMaps({ slug: product.slug, variantId, currency });
  const access = routeAccess(product, travelMode);
  if (!access) return <p className="route-map-note">Todavía no hay una ubicación publicada para esta ruta.</p>;
  return <div className="route-maps-content">
    {access.coordinates ? <Suspense fallback={<p className="route-map-placeholder" role="status">Cargando mapa…</p>}>
      <RouteMap coordinates={access.coordinates} label={product.locationId?.name || product.location || product.title} />
    </Suspense> : <p className="route-map-note">Este destino no tiene coordenadas publicadas. Puedes buscar su ubicación en Google Maps.</p>}
    <p className="route-map-caption">{access.meetingPoint ? 'Encuentro: ' + access.meetingPoint : 'Confirma el punto de encuentro con la organización.'}</p>
    {access.coordinates && <p className="route-map-note">El marcador sitúa la ubicación de referencia de la ruta.</p>}
    <form className="route-maps-form" onSubmit={(event) => { event.preventDefault(); consult(travelMode); }}>
      <Select label="Cómo te desplazas" value={travelMode} options={TRAVEL_MODES} onChange={(mode) => { reset(); setTravelMode(mode); }} />
      <button className="button button-small" type="submit" disabled={loading}>{loading ? 'Consultando…' : 'Consultar asistente IA'}</button>
    </form>
    <a className="catalog-inline-link route-maps-link" href={data?.status === 'available' ? data.mapsUrl : access.mapsUrl} target="_blank" rel="noopener noreferrer">Cómo llegar en Google Maps ↗</a>
    {loading && <p className="route-map-note" role="status">Preparando la información de llegada…</p>}
    {error && <ErrorState message={error} onRetry={() => consult(travelMode)} />}
    {data?.status === 'unavailable' && <p className="assistant-notice" role="status">{data.message}</p>}
    {data?.status === 'available' && (data.analysis.status === 'available'
      ? <div className="route-maps-answer"><h3>Tu llegada, en pocas palabras</h3><p className="assistant-answer">{data.analysis.text}</p></div>
      : <p className="route-map-note" role="status">{data.analysis.message || 'El asistente no está disponible. Puedes consultar Google Maps.'}</p>)}
  </div>;
}

export default function RouteMaps(props) {
  const [open, setOpen] = useState(false);
  return <details className="route-maps" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>
      <svg className="route-maps-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
      <span><strong>Cómo llegar</strong><small>Mapa y asistente de acceso</small></span>
      <svg className="route-maps-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
    </summary>
    {open && <MapsContent key={(props.variantId || '') + ':' + props.currency} {...props} />}
  </details>;
}
