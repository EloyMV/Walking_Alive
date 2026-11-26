import { useId, useState } from 'react';
import { isHttpImageUrl, normalizeImageUrls } from '../utils/imageUrls.js';
import CatalogImage from './CatalogImage';

export default function Carousel({ images = [], label = 'Imágenes de la ruta' }) {
  const urls = [...new Set(normalizeImageUrls(images).filter(isHttpImageUrl))];
  const [active, setActive] = useState(0);
  const index = active < urls.length ? active : 0;
  const imageId = useId();
  const move = (step) => setActive((index + step + urls.length) % urls.length);
  return <section className="catalog-carousel" aria-label={label} aria-roledescription="carrusel">
    <div className="catalog-carousel-stage" id={imageId}>
      <CatalogImage src={urls[index]} alt={label + (urls.length ? ', imagen ' + (index + 1) + ' de ' + urls.length : '')} eager />
      {urls.length > 1 && <>
        <button className="carousel-arrow carousel-arrow-prev" type="button" aria-label="Imagen anterior" aria-controls={imageId} onClick={() => move(-1)}>←</button>
        <button className="carousel-arrow carousel-arrow-next" type="button" aria-label="Imagen siguiente" aria-controls={imageId} onClick={() => move(1)}>→</button>
        <span className="carousel-count" aria-live="polite">{index + 1} / {urls.length}</span>
      </>}
    </div>
    {urls.length > 1 && <div className="carousel-thumbnails" aria-label="Elegir imagen">
      {urls.map((url, position) => <button type="button" key={url} aria-label={'Mostrar imagen ' + (position + 1)} aria-pressed={position === index} aria-controls={imageId} onClick={() => setActive(position)}>
        <CatalogImage src={url} alt={'Miniatura ' + (position + 1)} />
      </button>)}
    </div>}
  </section>;
}
