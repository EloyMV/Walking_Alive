import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function RouteMap({ coordinates, label }) {
  const container = useRef(null);
  const [tileError, setTileError] = useState(false);
  useEffect(() => {
    let map, observer, frame, active = true;
    setTileError(false);
    try {
      const animations = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      map = L.map(container.current, { scrollWheelZoom: false, zoomControl: false, zoomAnimation: animations, fadeAnimation: animations, markerZoomAnimation: animations }).setView([coordinates.latitude, coordinates.longitude], 13);
      L.control.zoom({ zoomInTitle: 'Acercar mapa', zoomOutTitle: 'Alejar mapa' }).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
      }).on('tileerror', () => { if (active) setTileError(true); }).addTo(map);
      const popup = document.createElement('span');
      popup.textContent = label;
      L.marker([coordinates.latitude, coordinates.longitude], {
        icon: L.divIcon({ className: 'route-map-pin', html: '<span></span>', iconSize: [26, 34], iconAnchor: [13, 34], popupAnchor: [0, -32] }),
        alt: 'Ubicación de la ruta: ' + label, title: label
      }).addTo(map).bindPopup(popup);
      const resize = () => { if (active) map.invalidateSize({ pan: false }); };
      observer = new ResizeObserver(resize);
      observer.observe(container.current);
      frame = requestAnimationFrame(resize);
    } catch { setTileError(true); }
    return () => { active = false; observer?.disconnect(); cancelAnimationFrame(frame); map?.remove(); };
  }, [coordinates.latitude, coordinates.longitude, label]);
  return <>
    <div ref={container} className="route-map-canvas" role="region" aria-label={'Mapa de la ubicación de ' + label} />
    {tileError && <p className="route-map-note" role="status">No se ha podido cargar todo el mapa. Puedes abrir el destino en Google Maps.</p>}
  </>;
}
