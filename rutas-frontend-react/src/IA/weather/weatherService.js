import { aiRequest } from '../aiApi.js';

export const weatherService = {
  async getRouteWeather(slug, { date, variantId, currency = 'EUR' }, options = {}) {
    const body = await aiRequest('/weather/' + encodeURIComponent(slug), {
      date, ...(variantId ? { variantId } : {}), currency
    }, { ...options, errorMessage: 'No se pudo consultar el tiempo. Inténtalo de nuevo en unos instantes.' });
    if (!['available', 'unavailable'].includes(body.status)) throw new Error('No se recibió una previsión válida.');
    return body;
  }
};
