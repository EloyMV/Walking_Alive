import { z } from 'zod';
import { isCalendarDate } from '../utils/weatherDates.js';

export const weatherParams = z.object({
  slug: z.string().trim().min(1).max(300).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
}).strict();
export const weatherBody = z.object({
  date: z.string().refine(isCalendarDate, 'La fecha debe ser un día válido con formato AAAA-MM-DD.').optional(),
  variantId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).default('EUR')
}).strict();
