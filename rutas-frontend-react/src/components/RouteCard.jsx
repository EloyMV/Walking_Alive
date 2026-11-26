import { Link } from 'react-router-dom';
import CatalogImage from './CatalogImage';
import { ROUTES } from '../routes/paths';
import { formatPrice } from '../utils/shopFormat.js';
import { normalizeImageUrls } from '../utils/imageUrls.js';

export default function RouteCard({ route, from, currency = 'EUR' }) {
  const detail = ROUTES.details(route.slug) + (currency !== 'EUR' ? '?currency=' + encodeURIComponent(currency) : '');
  return <article className="catalog-route-card">
    <Link to={detail} state={{ from }} className="catalog-card-link">
      <div className="catalog-card-photo">
        <CatalogImage src={normalizeImageUrls(route.url_image)[0]} alt={route.title} />
      </div>
      <div className="catalog-card-body">
        <p className="catalog-card-category">{route.categoryId?.name || 'Explora'} <span>·</span> {route.locationId?.name || route.location || 'Al aire libre'}</p>
        <h2>{route.title}</h2>
        <p className="catalog-card-description">{route.description || 'Descubre un nuevo camino y disfruta de la experiencia.'}</p>
        <div className="catalog-card-meta"><span>↝ {route.variantCount} {route.variantCount === 1 ? 'opción disponible' : 'opciones de recorrido'}</span></div>
        <div className="catalog-card-bottom"><span><small>Desde</small><strong>{formatPrice(route.minPrice, route.currency)}</strong></span><span className="catalog-card-cta">Ver experiencia <span aria-hidden="true">↗</span></span></div>
      </div>
    </Link>
  </article>;
}
