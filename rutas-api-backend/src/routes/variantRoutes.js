import { Router } from 'express';
import { z } from 'zod';
import { variantController } from '../controllers/variantController.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { urlImageSchema } from '../utils/urlImage.js';

const router = Router();
router.use(authenticate, authorize('administrador'));
const mongoId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Formato de ID inválido');
const idParams = z.object({ id: mongoId });
const status = z.string().trim().min(1).max(50);
const body = z.object({
  routeId: mongoId,
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(10000).optional(),
  sku: z.string().trim().min(1).max(100),
  price: z.union([
    z.string().trim().regex(/^\d+(\.\d+)?$/, 'El precio debe ser un decimal no negativo'),
    z.number().finite().min(0)
  ]),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  capacity: z.number().int().min(0),
  distanceKm: z.number().finite().min(0.1).nullable().optional(),
  difficulty: z.enum(['fácil', 'moderada', 'difícil']).nullable().optional(),
  durationMinutes: z.number().int().min(1).nullable().optional(),
  minimumAge: z.number().int().min(0).optional(),
  includesTransport: z.boolean().optional(),
  url_image: urlImageSchema,
  status: status.optional(),
  isActive: z.boolean().optional()
}).strict();

const queryShape = {
  includeDeleted: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  _id: mongoId.optional(),
  slug: z.string().trim().min(1).max(300).optional()
};
const numericFields = new Set(['capacity', 'distanceKm', 'durationMinutes', 'minimumAge']);
const booleanFields = new Set(['includesTransport', 'isActive']);
// Las query strings se convierten y después se validan con las reglas de cada campo.
for (const [field, schema] of Object.entries(body.shape)) {
  if (field === 'url_image') continue;
  let input = z.string().trim();
  if (numericFields.has(field)) input = input.min(1).transform(Number);
  if (booleanFields.has(field)) input = z.enum(['true', 'false']).transform((value) => value === 'true');
  queryShape[field] = input.pipe(schema).optional();
}

const nonEmpty = (schema) => schema.refine((data) => Object.keys(data).length > 0, {
  message: 'Debe proporcionar al menos un campo para actualizar'
});
const schemas = {
  list: z.object({ query: z.object(queryShape).strict() }),
  getById: z.object({ params: idParams }),
  getBySlug: z.object({ params: z.object({ slug: z.string().trim().min(1) }) }),
  create: z.object({ body }),
  update: z.object({ params: idParams, body: nonEmpty(body.partial()) }),
  associations: z.object({ params: idParams, body: nonEmpty(body.pick({
    routeId: true
  }).partial()) }),
  changeIsActive: z.object({
    params: idParams,
    body: z.object({ isActive: z.boolean() }).strict()
  }),
  changeStatus: z.object({
    params: idParams,
    body: z.object({ status }).strict()
  }),
  id: z.object({ params: idParams })
};

router.get('/', validateRequest(schemas.list), variantController.getAll);
router.get('/slug/:slug', validateRequest(schemas.getBySlug), variantController.getBySlug);
router.get('/:id', validateRequest(schemas.getById), variantController.getById);
router.post('/', validateRequest(schemas.create), variantController.create);
router.patch('/:id', validateRequest(schemas.update), variantController.update);
router.patch('/:id/associations', validateRequest(schemas.associations), variantController.updateAssociations);
router.patch('/:id/is-active', validateRequest(schemas.changeIsActive), variantController.changeIsActive);
router.patch('/:id/status', validateRequest(schemas.changeStatus), variantController.changeStatus);
router.patch('/:id/restore', validateRequest(schemas.id), variantController.restoreDelete);
router.delete('/:id', validateRequest(schemas.id), variantController.softDelete);

export default router;
