import { aiRequest } from './aiApi.js';
import { isGoogleMapsDirectionsUrl } from '../utils/maps.js';

export const mapsService = {
  async guide(slug, { variantId, currency = 'EUR', travelMode = 'driving' }, options) {
    const result = await aiRequest('/maps/' + encodeURIComponent(slug), { currency, travelMode, ...(variantId ? { variantId } : {}) }, options);
    if (result.status === 'unavailable' && typeof result.message === 'string' && result.message.trim()) return result;
    if (result.status !== 'available' || result.routeSlug !== slug || result.travelMode !== travelMode ||
        (variantId && result.variantId !== variantId) || !isGoogleMapsDirectionsUrl(result.mapsUrl) ||
        new URL(result.mapsUrl).searchParams.get('travelmode') !== travelMode || !result.destination || !['available', 'unavailable'].includes(result.analysis?.status) ||
        (result.analysis.status === 'available' && (typeof result.analysis.text !== 'string' || !result.analysis.text.trim()))) {
      throw new Error('No se recibió una respuesta válida del asistente de acceso.');
    }
    return result;
  }
};
