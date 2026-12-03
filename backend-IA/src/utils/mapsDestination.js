export function mapsDestination(route, travelMode) {
  const coordinates = route.coordinates;
  const label = [route.meetingPoint, route.destination, route.city, route.region, route.country]
    .filter(Boolean).filter((value, index, values) => values.indexOf(value) === index).join(', ');
  const destination = route.meetingPoint || !coordinates ? label.slice(0, 180) : `${coordinates.latitude},${coordinates.longitude}`;
  if (!destination) return null;
  const url = new URL('https://www.google.com/maps/dir/');
  url.search = new URLSearchParams({ api: '1', destination, travelmode: travelMode }).toString();
  return { label: label || 'Ubicación de la ruta', coordinates, meetingPoint: route.meetingPoint || null, mapsUrl: url.href };
}
