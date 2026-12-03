import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import useRoutes from '../hooks/useRoutes';
import Carousel from '../components/Carousel';
import RouteWeather from '../IA/weather/RouteWeather';
import RouteMaps from '../IA/maps/RouteMaps';
import RouteRecommendations from '../IA/recommendations/RouteRecommendations';
import RouteChat from '../IA/chat/RouteChat';
import ErrorState from '../components/ErrorState';
import Skeleton from '../components/Skeleton';
import { ROUTES } from '../routes/paths';
import { formatDistance, formatDuration, formatPrice, formatRouteDate } from '../utils/shopFormat.js';
import { normalizeImageUrls } from '../utils/imageUrls.js';

export default function Details() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const currency = params.get('currency') || 'EUR';
  const { product, loading, error, errorStatus, reload } = useRoutes({ mode: 'details', productSlug: slug, filters: { currency } });
  const [selection, setSelection] = useState('');
  const location = useLocation();
  const fallback = ROUTES.shop + '?' + new URLSearchParams({ ...(product?.categoryId?._id ? { categoryId: product.categoryId._id } : {}), ...(currency !== 'EUR' ? { currency } : {}) });
  const from = typeof location.state?.from === 'string' && /^\/shop(?:\?|$)/.test(location.state.from) ? location.state.from : fallback;
  if (loading) return <Skeleton rows={4} />;
  if (error) return <div className="catalog-page"><Link className="catalog-inline-link" to={from}>← Volver a las rutas</Link><div className="catalog-empty"><h1>{errorStatus === 404 ? 'Este camino no está disponible' : 'No se pudo cargar la experiencia'}</h1><ErrorState message={error} onRetry={errorStatus === 404 ? undefined : reload} /><Link className="button" to={ROUTES.shop}>Explorar otras rutas</Link></div></div>;
  if (!product) return null;
  const variant = product.variants.find((item) => item._id === selection) || product.variants[0];
  const metrics = {
    distanceKm: variant?.distanceKm ?? product.distanceKm,
    difficulty: variant?.difficulty ?? product.difficulty,
    durationMinutes: variant?.durationMinutes ?? product.durationMinutes
  };
  const images = [...normalizeImageUrls(variant?.url_image), ...normalizeImageUrls(product.url_image)];
  return <article className="catalog-page details-page">
    <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación"><Link to={ROUTES.home}>Inicio</Link><span aria-hidden="true">/</span><Link to={from}>{product.categoryId?.name || 'Explorar rutas'}</Link><span aria-hidden="true">/</span><span aria-current="page">{product.title}</span></nav>
    <Link className="catalog-inline-link details-back" to={from}>← Volver a los resultados</Link>
    <header className="details-heading"><p className="eyebrow">{product.categoryId?.name || 'VIVE EL CAMINO'} · {product.locationId?.name || product.location}</p><h1>{product.title}</h1><div className="details-meta"><span>↝ {formatDistance(metrics.distanceKm)}</span><span>◷ {formatDuration(metrics.durationMinutes)}</span><span className={'catalog-difficulty difficulty-' + ({ fácil: 'easy', moderada: 'medium', difícil: 'hard' }[metrics.difficulty] || 'medium')}>{metrics.difficulty}</span></div></header>
    <div className="details-layout">
      <div className="details-main">
        <Carousel key={product._id + ':' + (variant?._id || '')} images={images} label={product.title} />
        <section className="details-description"><p className="eyebrow">EL CAMINO TE ESPERA</p><h2>Una experiencia para recordar</h2><p>{product.description || 'Disfruta del entorno y descubre esta ruta a tu ritmo.'}</p></section>
        <section className="details-facts" aria-label="Información de la ruta">
          <div><span>Destino</span><strong>{product.locationId?.name || product.location || 'Por confirmar'}</strong></div>
          <div><span>Grupo</span><strong>{product.minParticipants}–{product.maxParticipants} personas</strong></div>
          {product.startAt && <div><span>Salida programada</span><strong>{formatRouteDate(product.startAt)}</strong></div>}
          {product.locationId?.meetingPoint && <div><span>Punto de encuentro</span><strong>{product.locationId.meetingPoint}</strong></div>}
          {product.locationId?.region && <div><span>Región</span><strong>{[product.locationId.region, product.locationId.country].filter(Boolean).join(', ')}</strong></div>}
        </section>
        <RouteMaps key={product.slug} product={product} variantId={variant?._id} currency={currency} />
        <RouteWeather key={product.slug + ":" + (variant?._id || "")} product={product} variantId={variant?._id} currency={currency} />
        {product.recommendedEquipment && <section className="details-description"><h2>En tu mochila</h2><p>{product.recommendedEquipment}</p></section>}
        {product.locationId?.description && <section className="details-description"><h2>Conoce el entorno</h2><p>{product.locationId.description}</p></section>}
        <RouteRecommendations key={product.slug + ':' + currency} product={product} currency={currency} selectedVariantId={variant?._id} onSelect={(id) => {
          setSelection(id);
          if (!product.variants.some((item) => item._id === id)) reload();
          const radio = document.getElementById('variant-' + id);
          if (radio) { radio.focus({ preventScroll: true }); radio.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
        }} />
        <RouteChat key={product.slug + ':' + (variant?._id || '') + ':' + currency} product={product} variantId={variant?._id} variantName={variant?.name || ''} currency={currency} />
      </div>
      <aside className="details-options" aria-label="Opciones de la experiencia" tabIndex={0}>
        <p className="eyebrow">EL CAMINO, A TU MANERA</p><h2>Elige tu experiencia</h2><p className="muted">Consulta qué incluye cada variante y encuentra la que va contigo.</p>
        <p className="assistant-jump"><a href="#route-recommendations">¿No sabes cuál elegir? Pide una recomendación ↗</a></p>
        <fieldset className="details-variants"><legend className="visually-hidden">Variantes disponibles</legend>
          {product.variants.map((item) => <label className={'details-variant' + (variant?._id === item._id ? ' is-selected' : '')} key={item._id}>
            <input type="radio" id={"variant-" + item._id} name="variant" value={item._id} checked={variant?._id === item._id} onChange={() => setSelection(item._id)} />
            <span><strong>{item.name}</strong><small>{formatDistance(item.distanceKm ?? product.distanceKm)} · {item.difficulty ?? product.difficulty} · {formatDuration(item.durationMinutes ?? product.durationMinutes)}</small><small>{item.includesTransport ? 'Con transporte incluido' : 'Sin transporte'}</small></span><b>{formatPrice(item.price, item.currency)}</b>
          </label>)}
        </fieldset>
        {variant && <div className="details-selected" aria-live="polite"><h3>{variant.name}</h3>{variant.description && <p>{variant.description}</p>}<ul><li><span>Distancia</span><strong>{formatDistance(metrics.distanceKm)}</strong></li><li><span>Dificultad</span><strong>{metrics.difficulty}</strong></li><li><span>Duración</span><strong>{formatDuration(metrics.durationMinutes)}</strong></li><li><span>Plazas disponibles</span><strong>{variant.capacity}</strong></li>{variant.minimumAge !== undefined && <li><span>Edad mínima</span><strong>{variant.minimumAge} años</strong></li>}<li><span>Transporte</span><strong>{variant.includesTransport ? 'Incluido' : 'No incluido'}</strong></li></ul><div className="details-price"><span>Precio de esta opción</span><strong>{formatPrice(variant.price, variant.currency)}</strong></div></div>}
        <Link className="button button-ghost" to={from}>Seguir explorando ↗</Link>
      </aside>
    </div>
  </article>;
}
