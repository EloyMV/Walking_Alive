import { z } from 'zod';
import { loadRouteContext } from './routeContextService.js';
import { compareDecimal } from '../utils/decimal.js';
import { AppError } from '../utils/appError.js';
import { RECOMMENDATION_PROMPT } from '../prompts/recommendationPrompt.js';

const difficulties = { fácil: 0, moderada: 1, difícil: 2 };
const levels = { beginner: 0, intermediate: 1, advanced: 2 };
export function matchingVariants(variants, preferences) {
  return variants.filter((variant) => {
    if (variant.difficulty == null || difficulties[variant.difficulty] > levels[preferences.experience]) return false;
    if (preferences.maxPrice !== undefined && compareDecimal(variant.price, preferences.maxPrice) > 0) return false;
    if (preferences.maxDurationMinutes !== undefined &&
        (variant.durationMinutes == null || variant.durationMinutes > preferences.maxDurationMinutes)) return false;
    if (preferences.transport === 'included' && variant.includesTransport !== true) return false;
    if (preferences.transport === 'not_included' && variant.includesTransport !== false) return false;
    return true;
  });
}
export function createRecommendationService({ catalog, agent, aiEnabled }) {
  return {
    async recommend(slug, { currency, preferences }) {
      const context = await loadRouteContext(catalog, slug, currency);
      const eligible = matchingVariants(context.variants, preferences);
      if (!eligible.length) return {
        status: 'no_match',
        message: 'Ninguna variante disponible cumple todas tus preferencias. Prueba con más tiempo, otro nivel o un presupuesto mayor.'
      };
      if (!aiEnabled) throw new AppError('El asistente de recomendaciones no está disponible en este momento.', 503, 'AI_NOT_CONFIGURED');
      const answer = await agent.run({
        prompt: RECOMMENDATION_PROMPT,
        messages: [{ role: 'user', content: 'Ayúdame a elegir una variante con estas preferencias: ' + JSON.stringify(preferences) }],
        toolName: 'get_matching_variants', toolDescription: 'Obtiene las variantes disponibles de esta ruta que cumplen las preferencias verificadas.',
        context: {
          route: { title: context.route.title, destination: context.route.destination },
          preferences,
          variants: eligible.map(({ capacity, minimumAge, description, ...option }) => option)
        }, json: true
      });
      let parsed;
      try { parsed = JSON.parse(answer); } catch {
        throw new AppError('No se pudo obtener una recomendación válida. Inténtalo de nuevo.', 502, 'AI_INVALID_RESPONSE');
      }
      const result = z.object({ variantId: z.string(), reason: z.string().trim().min(1).max(1600) }).strict().safeParse(parsed);
      const chosen = result.success && eligible.find((variant) => variant.id === result.data.variantId);
      if (!chosen) throw new AppError('La recomendación no corresponde a una opción disponible.', 502, 'AI_INVALID_RESPONSE');
      return { status: 'recommended', variant: chosen, explanation: result.data.reason };
    }
  };
}
