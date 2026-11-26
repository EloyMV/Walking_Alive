import { Link, useNavigate } from 'react-router-dom';
import useRoutes from '../hooks/useRoutes';
import Search from '../components/Search';
import CatalogImage from '../components/CatalogImage';
import CollectionCarousel from '../components/CollectionCarousel';
import ErrorState from '../components/ErrorState';
import { ROUTES } from '../routes/paths';
import { normalizeImageUrls } from '../utils/imageUrls.js';

export default function Home() {
  const navigate = useNavigate();
  const { categories, homeLocations, guides, loading, error, reload } = useRoutes({ mode: 'home' });
  const search = (q) => navigate(ROUTES.shop + (q ? '?' + new URLSearchParams({ q }) : ''));
  const explore = <Link className="catalog-inline-link" to={ROUTES.shop}>Ver todas las rutas <span aria-hidden="true">↗</span></Link>;
  return <div className="catalog-page home-page">
    <section className="home-hero">
      <div className="home-hero-copy">
        <p className="eyebrow">MENOS RUTINA. MÁS CAMINO.</p>
        <h1>Ahí fuera<br />hay algo <em>para ti.</em></h1>
        <p className="home-hero-description">Senderos que sorprenden, montañas que inspiran y lugares con historia. Encuentra tu próxima experiencia con WalkingAlive.</p>
        <Search onSearch={search} placeholder="¿Qué camino te apetece descubrir?" />
        <div className="home-hero-caption"><span aria-hidden="true">↝</span> Elige una ruta. Vívela a tu manera.</div>
      </div>
      <div className="home-hero-visual">
        <CatalogImage src={normalizeImageUrls(categories[0]?.url_image)[0]} alt="Naturaleza y caminos por descubrir" eager />
        <div className="home-photo-note"><span className="eyebrow">TU PRÓXIMA HISTORIA</span><strong>Empieza con<br />el primer paso.</strong><span>WalkingAlive · Más caminos, más vida</span></div>
      </div>
    </section>
    {error ? <ErrorState message={error} onRetry={reload} /> : <>
      <CollectionCarousel title="Categorías para cada aventura" eyebrow="ENCUENTRA TU FORMA DE EXPLORAR" items={categories} loading={loading} emptyMessage="Pronto encontrarás aquí nuevas categorías para explorar." action={explore} renderItem={(category, index) => <Link to={ROUTES.shop + '?' + new URLSearchParams({ categoryId: category._id })} className="home-category-card">
        <CatalogImage src={normalizeImageUrls(category.url_image)[0]} alt={category.name} />
        <div className="home-category-overlay"><span className="home-category-number">{String(index + 1).padStart(2, '0')} / EXPLORA</span><h3>{category.name}</h3><p>{category.description}</p><span className="home-category-arrow" aria-hidden="true">↗</span></div>
      </Link>} />
      <CollectionCarousel title="Ubicaciones que te sorprenderán" eyebrow="ELIGE TU PRÓXIMO DESTINO" items={homeLocations} loading={loading} emptyMessage="Estamos preparando nuevos destinos para ti." renderItem={(place) => <Link to={ROUTES.shop + '?' + new URLSearchParams({ locationId: place._id })} className="home-category-card home-location-card">
        <CatalogImage src={normalizeImageUrls(place.url_image)[0]} alt={place.name} />
        <div className="home-category-overlay"><span className="home-category-number">{[place.region, place.country].filter(Boolean).join(' · ') || 'DESCUBRE EL ENTORNO'}</span><h3>{place.name}</h3><p>{place.description || place.city}</p><span className="home-category-arrow" aria-hidden="true">↗</span></div>
      </Link>} />
      <CollectionCarousel title="Guías que conocen el camino" eyebrow="EN LA MEJOR COMPAÑÍA" items={guides} loading={loading} emptyMessage="Pronto podrás conocer a los guías de nuestras experiencias." renderItem={(guide) => <article className="home-guide-card">
        <CatalogImage src={normalizeImageUrls(guide.url_image)[0]} alt={guide.name} />
        <div className="home-guide-body"><span className="home-guide-specialty">{guide.specialty || 'Guía de experiencias'}</span><h3>{guide.name}</h3><p>{guide.description || 'Descubre el entorno de la mano de quien mejor conoce sus caminos.'}</p></div>
      </article>} />
    </>}
    <section className="home-manifesto"><span aria-hidden="true">↝</span><div><p className="eyebrow">SAL. RESPIRA. DESCUBRE.</p><h2>Lo mejor del camino<br />es lo que te llevas.</h2></div><p>No hace falta ir muy lejos para cambiar de perspectiva. Encuentra una experiencia a tu ritmo y deja que el camino te sorprenda.</p><Link className="button" to={ROUTES.shop}>Encontrar mi próxima ruta ↗</Link></section>
  </div>;
}
