import { z } from 'zod';
export { weatherParams as assistantParams } from './weatherSchemas.js';

const currency = z.string().regex(/^[A-Z]{3}$/).default('EUR');
const id = z.string().regex(/^[a-f\d]{24}$/i);
export const recommendationBody = z.object({
  currency,
  preferences: z.object({
    experience: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
    maxPrice: z.string().trim().max(34).regex(/^\d+(\.\d+)?$/).optional(),
    maxDurationMinutes: z.number().int().min(1).max(2880).optional(),
    transport: z.enum(['any', 'included', 'not_included']).default('any')
  }).strict().prefault({})
}).strict();

const history = z.array(z.object({
  role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(1500)
}).strict()).max(8).refine((items) => items.length % 2 === 0 &&
  items.every((item, index) => item.role === (index % 2 ? 'assistant' : 'user')),
'El historial debe contener parejas completas de preguntas y respuestas.').default([]);

export const chatBody = z.object({
  currency, variantId: id.optional(),
  message: z.string().trim().min(1).max(1000), history
}).strict();

export const mapsBody = z.object({
  currency, variantId: id.optional(),
  travelMode: z.enum(['driving', 'walking', 'bicycling', 'transit']).default('driving')
}).strict();
