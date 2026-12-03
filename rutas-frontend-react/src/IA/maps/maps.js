export const TRAVEL_MODES = [
  { value: 'driving', label: 'En coche' }, { value: 'walking', label: 'A pie' },
  { value: 'bicycling', label: 'En bicicleta' }, { value: 'transit', label: 'Transporte público' }
];
const text = (value) => typeof value === 'string' ? value.trim() : '';
export function routeAccess(product, travelMode = 'driving') {
  const place = product?.locationId;
  const coordinates = typeof place?.latitude === 'number' && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90 &&
    typeof place?.longitude === 'number' && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180
    ? { latitude: place.latitude, longitude: place.longitude } : null;
  const meetingPoint = text(place?.meetingPoint);
  const label = [meetingPoint, text(place?.name || product?.location), text(place?.city), text(place?.region), text(place?.country)]
    .filter(Boolean).filter((value, index, values) => values.indexOf(value) === index).join(', ');
  const destination = meetingPoint || !coordinates ? label.slice(0, 180) : `${coordinates.latitude},${coordinates.longitude}`;
  if (!destination || !TRAVEL_MODES.some((mode) => mode.value === travelMode)) return null;
  const url = new URL('https://www.google.com/maps/dir/');
  url.search = new URLSearchParams({ api: '1', destination, travelmode: travelMode }).toString();
  return { coordinates, meetingPoint, label: label || 'Ubicación de la ruta', mapsUrl: url.href };
}
export function isGoogleMapsDirectionsUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://www.google.com' && url.pathname === '/maps/dir/' && !url.username && !url.password &&
      url.searchParams.get('api') === '1' && Boolean(url.searchParams.get('destination')) &&
      TRAVEL_MODES.some((mode) => mode.value === url.searchParams.get('travelmode'));
  } catch { return false; }
}
