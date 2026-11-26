import { useState } from 'react';

export default function CatalogImage({ src, alt, className = '', eager = false }) {
  const [failedUrl, setFailedUrl] = useState(null);
  return <div className={'catalog-image ' + className}>
    {src && failedUrl !== src
      ? <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} onError={() => setFailedUrl(src)} />
      : <div className="catalog-image-fallback" role="img" aria-label={alt + '. Imagen no disponible'}>
        <svg viewBox="0 0 200 140" fill="none" aria-hidden="true"><circle cx="148" cy="36" r="15" fill="#e7a663" /><path d="m10 119 61-86 43 59 25-34 51 61" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><path d="m54 56 17 9 13-10M83 137c43-17 62-30 29-38" stroke="currentColor" strokeWidth="2" strokeDasharray="5 6" /></svg>
        <span>Un camino por descubrir</span>
      </div>}
  </div>;
}
