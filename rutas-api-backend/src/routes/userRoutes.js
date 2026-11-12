import { Router } from 'express';
import { z } from 'zod';
import { userController } from '../controllers/userController.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import { userBody as body } from '../validators/userSchemas.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';

const router = Router();
router.use(authenticate, authorize('administrador'));
const mongoId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Formato de ID inválido');
const idParams = z.object({ id: mongoId });
const status = z.string().trim().min(1).max(50);
const queryShape = {
  includeDeleted: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  _id: mongoId.optional(),
  slug: z.string().trim().min(1).max(300).optional()
};
// Validar filtros simples y convertir los booleanos de la query explícitamente.
for (const [field, schema] of Object.entries(body.shape)) {
  if (field === 'password' || field === 'passwordHash' || field === 'url_image') continue;
  let input = z.string().trim();
  if (field === 'isActive') input = z.enum(['true', 'false']).transform((value) => value === 'true');
  queryShape[field] = input.pipe(schema).optional();
}

const schemas = {
  list: z.object({ query: z.object(queryShape).strict() }),
  getById: z.object({ params: idParams }),
  getBySlug: z.object({ params: z.object({ slug: z.string().trim().min(1) }) }),
  create: z.object({ body: body.refine((data) => Boolean(data.password || data.passwordHash), {
    message: 'Debe proporcionar password o passwordHash'
  }).refine((data) => !(data.password && data.passwordHash), {
    message: 'Usa password o passwordHash, no ambos'
  }) }),
  update: z.object({
    params: idParams,
    body: body.partial().refine((data) => Object.keys(data).length > 0, {
      message: 'Debe proporcionar al menos un campo para actualizar'
    })
  }),
  associations: z.object({
    params: idParams,
    body: body.pick({ roleId: true }).partial().refine((data) => Object.keys(data).length > 0, {
      message: 'Debe proporcionar al menos un campo para actualizar'
    })
  }),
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

router.get('/', validateRequest(schemas.list), userController.getAll);
router.get('/slug/:slug', validateRequest(schemas.getBySlug), userController.getBySlug);
router.get('/:id', validateRequest(schemas.getById), userController.getById);
router.post('/', validateRequest(schemas.create), userController.create);
router.patch('/:id', validateRequest(schemas.update), userController.update);
router.patch('/:id/associations', validateRequest(schemas.associations), userController.updateAssociations);
router.patch('/:id/is-active', validateRequest(schemas.changeIsActive), userController.changeIsActive);
router.patch('/:id/status', validateRequest(schemas.changeStatus), userController.changeStatus);
router.patch('/:id/restore', validateRequest(schemas.id), userController.restoreDelete);
router.delete('/:id', validateRequest(schemas.id), userController.softDelete);

export default router;
