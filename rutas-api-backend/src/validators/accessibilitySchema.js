import { z } from 'zod';
import { ACCESSIBILITY_THEMES, ACCESSIBILITY_VISIONS } from '../utils/accessibility.js';

// Se guarda una configuración completa; el usuario no puede añadir campos arbitrarios.
export const accessibilityBody = z.object({
  theme: z.enum(ACCESSIBILITY_THEMES),
  fontScale: z.number().finite().min(.9).max(1.5),
  vision: z.enum(ACCESSIBILITY_VISIONS)
}).strict();
