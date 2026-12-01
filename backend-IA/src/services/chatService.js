import { loadRouteContext } from './routeContextService.js';
import { CHAT_PROMPT } from '../prompts/chatPrompt.js';
import { AppError } from '../utils/appError.js';

export function createChatService({ catalog, agent, aiEnabled }) {
  return {
    async ask(slug, { currency, variantId, message, history }) {
      const context = await loadRouteContext(catalog, slug, currency, variantId);
      if (!aiEnabled) throw new AppError('El asistente de preguntas no está disponible en este momento.', 503, 'AI_NOT_CONFIGURED');
      const answer = await agent.run({
        prompt: CHAT_PROMPT,
        messages: [...history, { role: 'user', content: message }],
        toolName: 'get_route_information', toolDescription: 'Obtiene información pública actualizada de esta ruta y de la variante seleccionada.',
        context
      });
      return { answer, variantId: context.selectedVariant.id, routeSlug: slug };
    }
  };
}
