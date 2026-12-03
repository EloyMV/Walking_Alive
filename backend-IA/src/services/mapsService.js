import { loadRouteContext } from './routeContextService.js';
import { mapsDestination } from '../utils/mapsDestination.js';
import { MAPS_PROMPT } from '../prompts/mapsPrompt.js';

export function createMapsService({ catalog, agent, aiEnabled }) {
  return {
    async guide(slug, { currency, variantId, travelMode }) {
      const context = await loadRouteContext(catalog, slug, currency, variantId);
      const destination = mapsDestination(context.route, travelMode);
      if (!destination) return { status: 'unavailable', message: 'Esta ruta todavía no tiene una ubicación publicada para preparar la llegada.' };
      const { mapsUrl, ...place } = destination;
      let analysis = { status: 'unavailable', message: 'El resumen del asistente no está disponible. Puedes abrir las indicaciones en Google Maps.' };
      if (aiEnabled) {
        try {
          const text = await agent.run({
            prompt: MAPS_PROMPT,
            messages: [{ role: 'user', content: 'Ayúdame a preparar la llegada a esta ruta con el modo de desplazamiento seleccionado.' }],
            toolName: 'get_route_access', toolDescription: 'Consulta la ubicación pública, el punto de encuentro y el transporte de la opción actual.',
            context: {
              route: { title: context.route.title, destination: context.route.destination, city: context.route.city, region: context.route.region, country: context.route.country, meetingPoint: context.route.meetingPoint },
              travelMode, variant: { name: context.selectedVariant.name, ...(context.selectedVariant.includesTransport === true ? { includesTransport: true } : {}) }
            }
          });
          if (typeof text === 'string' && text.trim() && text.length <= 1600) analysis = { status: 'available', text: text.trim() };
        } catch { /* El mapa y el enlace funcionan aunque el proveedor de IA falle. */ }
      }
      return { status: 'available', routeSlug: slug, variantId: context.selectedVariant.id, travelMode, destination: place, mapsUrl, analysis };
    }
  };
}
