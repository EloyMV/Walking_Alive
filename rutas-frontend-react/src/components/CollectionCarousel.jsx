import { useEffect, useId, useRef, useState } from 'react';
import Skeleton from './Skeleton';

export default function CollectionCarousel({ title, eyebrow, items, renderItem, loading, emptyMessage, action }) {
  const id = useId();
  const track = useRef(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => setEdges({
      previous: element.scrollLeft > 2,
      next: element.scrollLeft + element.clientWidth < element.scrollWidth - 2
    });
    measure();
    element.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => { observer.disconnect(); element.removeEventListener('scroll', measure); };
  }, [items.length, loading]);

  function move(direction) {
    const element = track.current;
    if (!element) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({ left: direction * element.clientWidth * .9, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  return <section className="home-collection" aria-labelledby={id + '-title'} aria-roledescription="carrusel">
    <div className="catalog-section-heading">
      <div><p className="eyebrow">{eyebrow}</p><h2 id={id + '-title'}>{title}</h2></div>
      <div className="collection-heading-actions">
        {action}
        <div className="collection-controls">
          <button type="button" aria-label={'Anterior en ' + title} aria-controls={id} disabled={!edges.previous || loading} onClick={() => move(-1)}>←</button>
          <button type="button" aria-label={'Siguiente en ' + title} aria-controls={id} disabled={!edges.next || loading} onClick={() => move(1)}>→</button>
        </div>
      </div>
    </div>
    {loading ? <Skeleton rows={1} /> : items.length ? <ul id={id} ref={track} className="collection-track" tabIndex={0} aria-label={title}>
      {items.map((item, index) => <li className="collection-slide" key={item._id}>{renderItem(item, index)}</li>)}
    </ul> : <div className="catalog-empty"><p>{emptyMessage}</p></div>}
  </section>;
}
