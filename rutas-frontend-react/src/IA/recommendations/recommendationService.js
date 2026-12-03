import { aiRequest } from '../aiApi.js';

export const recommendationService = {
  async recommend(slug, preferences, currency = 'EUR', options) {
    const result = await aiRequest('/recommendations/' + encodeURIComponent(slug), { currency, preferences }, options);
    if (!['recommended', 'no_match'].includes(result.status) ||
        (result.status === 'recommended' && (!result.variant?.id || typeof result.explanation !== 'string'))) {
      throw new Error('No se recibió una recomendación válida.');
    }
    return result;
  }
};
