import { aiRequest } from '../aiApi.js';

export const chatService = {
  async ask(slug, { message, history, variantId, currency = 'EUR' }, options) {
    const result = await aiRequest('/chat/' + encodeURIComponent(slug), {
      message, history, ...(variantId ? { variantId } : {}), currency
    }, options);
    if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('No se recibió una respuesta válida.');
    return result;
  }
};
