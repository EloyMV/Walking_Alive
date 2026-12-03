import { AppError } from '../utils/appError.js';

const text = (value, max = 1000) => typeof value === 'string' ? value.slice(0, max) : '';
const number = (value) => typeof value === 'number' && Number.isFinite(value) ? value : null;

// Lista explícita de datos públicos: nunca se envía al modelo el documento completo.
export async function loadRouteContext(catalog, slug, currency, variantId) {
  const route = await catalog.getRoute(slug, currency);
  if (!route || route.slug !== slug || !Array.isArray(route.variants)) {
    throw new AppError('Esta ruta no está disponible.', 404, 'ROUTE_NOT_FOUND');
  }
  const variants = route.variants.filter((item) =>
    /^[a-f\d]{24}$/i.test(String(item._id)) && item.currency === currency && item.capacity > 0 &&
    !item.deletedAt && item.isActive !== false && (!item.status || item.status === 'available') &&
    /^\d+(\.\d+)?$/.test(String(item.price)) && String(item.price).length <= 34
  ).map((item) => ({
    id: String(item._id), name: text(item.name, 150), description: text(item.description, 1500),
    price: String(item.price), currency, capacity: number(item.capacity),
    distanceKm: number(item.distanceKm ?? route.distanceKm),
    durationMinutes: number(item.durationMinutes ?? route.durationMinutes),
    difficulty: ['fácil', 'moderada', 'difícil'].includes(item.difficulty ?? route.difficulty) ? item.difficulty ?? route.difficulty : null,
    minimumAge: number(item.minimumAge), includesTransport: typeof item.includesTransport === 'boolean' ? item.includesTransport : null
  }));
  if (!variants.length) throw new AppError('Esta ruta no tiene opciones disponibles.', 404, 'ROUTE_NOT_FOUND');
  const selected = variantId ? variants.find((item) => item.id === variantId) : variants[0];
  if (!selected) throw new AppError('La variante seleccionada no está disponible.', 404, 'VARIANT_NOT_FOUND');
  const place = route.locationId;
  return {
    route: {
      slug, title: text(route.title, 200), description: text(route.description, 4000),
      destination: text(place?.name || route.location, 200),
      city: text(place?.city, 100), region: text(place?.region, 150), country: text(place?.country, 100),
      coordinates: typeof place?.latitude === 'number' && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90 &&
        typeof place?.longitude === 'number' && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180
        ? { latitude: place.latitude, longitude: place.longitude } : null,
      meetingPoint: text(place?.meetingPoint, 1000), startAt: text(route.startAt, 50) || null,
      minParticipants: number(route.minParticipants), maxParticipants: number(route.maxParticipants),
      recommendedEquipment: text(route.recommendedEquipment, 1500)
    },
    variants, selectedVariant: selected
  };
}
