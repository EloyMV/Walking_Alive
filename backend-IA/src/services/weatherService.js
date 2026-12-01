import { AppError } from '../utils/appError.js';
import { dateKey, forecastRange } from '../utils/weatherDates.js';

export function createWeatherService({ catalog, weather, agent, aiEnabled, now = () => new Date() }) {
  const cache = new Map();
  const pending = new Map();
  return {
    async getRouteWeather(slug, { variantId, date: selectedDate, currency }) {
      // Se consulta siempre el catálogo antes de usar la caché: una baja debe ocultarse al momento.
      const route = await catalog.getRoute(slug, currency);
      if (!route || route.slug !== slug || !Array.isArray(route.variants) || !route.variants.length) {
        throw new AppError('Esta ruta no está disponible.', 404, 'ROUTE_NOT_FOUND');
      }
      const variant = variantId ? route.variants.find((item) => item._id === variantId) : route.variants[0];
      if (!variant) throw new AppError('La variante seleccionada no está disponible.', 404, 'VARIANT_NOT_FOUND');
      const range = forecastRange(now());
      const date = selectedDate || (route.startAt && dateKey(route.startAt)) || range.min;
      const place = route.locationId;
      const base = {
        route: { slug, title: route.title, variantId: variant._id, variantName: variant.name },
        date, scheduledDate: route.startAt ? dateKey(route.startAt) : null,
        location: { name: place?.name || route.location || '', latitude: place?.latitude ?? null, longitude: place?.longitude ?? null },
        range
      };
      if (!Number.isFinite(place?.latitude) || !Number.isFinite(place?.longitude) ||
          Math.abs(place.latitude) > 90 || Math.abs(place.longitude) > 180) {
        return { ...base, status: 'unavailable', reason: 'missing_coordinates', message: 'Este destino todavía no tiene coordenadas para consultar el tiempo.' };
      }
      if (date < range.min || date > range.max) {
        return { ...base, status: 'unavailable', reason: 'date_out_of_range', message: 'La previsión está disponible desde hoy hasta los próximos 15 días. Selecciona una fecha dentro de ese periodo.' };
      }
      const key = JSON.stringify([slug, variant._id, date, currency, place.latitude, place.longitude, variant.distanceKm, variant.difficulty, variant.durationMinutes]);
      const saved = cache.get(key);
      if (saved && saved.expires > now().getTime()) return saved.data;
      if (pending.has(key)) return pending.get(key);
      const task = (async () => {
        let forecast;
        const getForecast = async () => {
          if (!forecast) forecast = await weather.getForecast({ latitude: place.latitude, longitude: place.longitude, date });
          return forecast;
        };
        let explanation = null;
        if (aiEnabled) {
          try {
            explanation = await agent.explain({
              title: route.title, destination: base.location.name, date,
              variant: { name: variant.name, distanceKm: variant.distanceKm ?? route.distanceKm,
                difficulty: variant.difficulty ?? route.difficulty, durationMinutes: variant.durationMinutes ?? route.durationMinutes }
            }, getForecast);
          } catch (error) {
            if (error?.code === 'WEATHER_UNAVAILABLE') throw error;
            // El fallo de IA no oculta la previsión real ni se presenta como respuesta generada.
          }
        }
        await getForecast();
        const data = { ...base, status: 'available', forecast, fetchedAt: now().toISOString(),
          analysis: { status: explanation ? 'available' : 'unavailable', text: explanation } };
        for (const [oldKey, value] of cache) if (value.expires <= now().getTime()) cache.delete(oldKey);
        if (cache.size >= 100) cache.delete(cache.keys().next().value);
        cache.set(key, { data, expires: now().getTime() + (explanation || !aiEnabled ? 600000 : 30000) });
        return data;
      })();
      pending.set(key, task);
      try { return await task; } finally { pending.delete(key); }
    }
  };
}
