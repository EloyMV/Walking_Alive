import { z } from 'zod';
import { passwordSchema } from '../utils/password.js';
import { urlImageSchema } from '../utils/urlImage.js';
import { accessibilityBody } from './accessibilitySchema.js';

export const userBody = z.object({
  username: z.string().trim().min(3).max(50).toLowerCase().regex(/^[a-z0-9_.-]+$/).optional(),
  roleId: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Formato de ID inválido'),
  name: z.string().trim().min(1).max(150),
  lastName: z.string().trim().min(1).max(150),
  email: z.string().trim().email().max(150).toLowerCase(),
  password: passwordSchema.optional(),
  // Compatibilidad con el contrato administrativo anterior; nunca se usa como texto plano.
  passwordHash: z.string().min(1).max(1024).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  url_image: urlImageSchema,
  status: z.string().trim().min(1).max(50).optional(),
  isActive: z.boolean().optional()
}).strict();

export const loginBody = z.object({
  email: userBody.shape.email.optional(),
  username: userBody.shape.username,
  password: z.string().min(1).max(128)
}).strict().refine((data) => Boolean(data.email) !== Boolean(data.username), {
  message: 'Introduce el correo electrónico o el nombre de usuario'
});

export const profileBody = userBody.pick({
  name: true, lastName: true, username: true, email: true, phone: true, url_image: true
}).partial().extend({ accessibility: accessibilityBody.optional() }).refine((data) => Object.keys(data).length > 0, {
  message: 'Debe proporcionar al menos un campo para actualizar'
});
