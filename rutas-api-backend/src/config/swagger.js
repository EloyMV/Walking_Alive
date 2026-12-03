import swaggerUi from 'swagger-ui-express';
import { addShopDocumentation } from './shopSwagger.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { Location } from '../models/Location.js';
import { Guide } from '../models/Guide.js';
import { Route } from '../models/Route.js';
import { Variant } from '../models/Variant.js';

const resources = [
  { path: 'roles', model: Role },
  { path: 'users', model: User, associations: ['roleId'] },
  { path: 'categories', model: Category },
  { path: 'locations', model: Location },
  { path: 'guides', model: Guide, associations: ['userId'] },
  {
    path: 'routes', model: Route,
    associations: ['categoryId', 'locationId', 'guideId', 'createdByUserId'],
    filters: ['categoryId', 'locationId', 'guideId', 'createdByUserId', 'difficulty', 'status', 'isActive']
  },
  { path: 'variants', model: Variant, associations: ['routeId'] }
];
const protectedFields = new Set(['_id', 'id', 'slug', 'deletedAt', 'createdAt', 'updatedAt', '__v']);
const limit = (value) => Array.isArray(value) ? value[0] : value;

// Documentar los campos de los modelos sin exponer campos de auditoría como entradas.
const propertyFor = (path) => {
  const options = path.options;
  let schema;
  switch (path.instance) {
    case 'ObjectId': schema = { type: 'string', pattern: '^[a-fA-F0-9]{24}$' }; break;
    case 'Boolean': schema = { type: 'boolean' }; break;
    case 'Number':
      schema = { type: (path.path === 'durationMinutes' || path.validators.some(({ validator }) => validator === Number.isInteger)) ? 'integer' : 'number' };
      if (options.min !== undefined) schema.minimum = limit(options.min);
      if (options.max !== undefined) schema.maximum = limit(options.max);
      break;
    case 'Decimal128':
      schema = { oneOf: [{ type: 'string', pattern: '^\\d+(\\.\\d+)?$' }, { type: 'number', minimum: 0 }], example: '12.50' };
      break;
    case 'Date': schema = { type: 'string', format: 'date-time' }; break;
    default:
      schema = { type: 'string' };
      if (options.minlength !== undefined) schema.minLength = limit(options.minlength);
      if (options.maxlength !== undefined) schema.maxLength = limit(options.maxlength);
      if (path.enumValues?.length) schema.enum = path.enumValues;
      if (options.match) schema.pattern = options.match.source;
  }
  if (options.default === null) schema.nullable = true;
  else if (options.default !== undefined && typeof options.default !== 'function') schema.default = options.default;
  if (path.path === 'passwordHash') {
    schema.writeOnly = true;
    schema.description = 'Hash ya calculado; nunca se devuelve en las respuestas.';
  }
  return schema;
};
const jsonBody = (schema) => ({ required: true, content: { 'application/json': { schema } } });
const idParameter = { name: 'id', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' } };
const responses = (status) => ({
  [status]: { description: status === 204 ? 'Borrado lógico completado, incluso si ya estaba borrado' : 'Operación completada' },
  400: { description: 'Petición inválida' },
  401: { description: 'Sesión ausente, inválida o caducada' },
  403: { description: 'El rol actual no permite esta operación' },
  404: { description: 'Documento o relación no encontrados' },
  409: { description: 'Conflicto con un campo único' }
});
export const swaggerDocument = {
  openapi: '3.0.0',
  info: { title: 'Rutas API', version: '1.0.0', description: 'Gestión de rutas y entidades relacionadas' },
  servers: [{ url: '/api', description: 'API en el origen actual, incluido el gateway' }],
  paths: {},
  security: [{ bearerAuth: [] }],
  components: {
    schemas: {},
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }
  }
};

for (const resource of resources) {
  const { path, model, associations } = resource;
  const properties = {};
  const required = [];
  model.schema.eachPath((name, schemaPath) => {
    if (protectedFields.has(name)) return;
    properties[name] = propertyFor(schemaPath);
    if (name === 'url_image') {
      properties[name] = {
        type: 'array',
        items: { type: 'string', format: 'uri', pattern: '^https?://' },
        default: [],
        description: 'Lista de URLs HTTP/HTTPS de imágenes. Usa [] para quitarlas todas.'
      };
    }
    // El estado tiene un default y los cuerpos HTTP permiten omitirlo.
    if (name !== 'status' && schemaPath.options.required && typeof schemaPath.options.required !== 'function') required.push(name);
  });
  if (model === Route) {
    for (const field of associations) properties[field].nullable = true;
  }
  if (model === User) {
    properties.password = { type: 'string', format: 'password', minLength: 8, maxLength: 128, writeOnly: true, description: 'El servidor calcula el hash Argon2id. No combinar con passwordHash.' };
    properties.passwordHash.maxLength = 1024;
    properties.passwordHash.deprecated = true;
    properties.passwordHash.description = 'Compatibilidad administrativa con hashes precalculados. Solo los hashes Argon2 permiten iniciar sesión; nunca se devuelve.';
    required.splice(required.indexOf('passwordHash'), 1);
  }
  const input = { type: 'object', additionalProperties: false, properties, required };
  if (model === Route) input.anyOf = [{ required: ['location'] }, { required: ['locationId'] }];
  if (model === User) input.oneOf = [{ required: ['password'] }, { required: ['passwordHash'] }];
  swaggerDocument.components.schemas[`${model.modelName}Input`] = input;
  swaggerDocument.components.schemas[`${model.modelName}Update`] = {
    type: 'object', additionalProperties: false, properties, minProperties: 1
  };
  const ref = (suffix) => ({ $ref: `#/components/schemas/${model.modelName}${suffix}` });
  const operation = (summary, status, extra = {}) => ({
    tags: [path], summary, description: 'Requiere un usuario autenticado con rol Administrador.',
    responses: responses(status), ...extra
  });
  const queryProperties = { ...properties, _id: idParameter.schema, slug: { type: 'string' } };
  const filters = resource.filters || Object.keys(queryProperties).filter((key) => !['password', 'passwordHash', 'url_image'].includes(key));
  swaggerDocument.paths[`/${path}`] = {
    get: operation('Listar y filtrar', 200, {
      parameters: [...filters.map((name) => {
        const schema = { ...queryProperties[name] };
        delete schema.default;
        delete schema.nullable;
        return { name, in: 'query', schema };
      }), { name: 'includeDeleted', in: 'query', schema: { type: 'boolean', default: false }, description: 'Incluir también los documentos eliminados mediante borrado lógico.' }]
    }),
    post: operation('Crear', 201, { requestBody: jsonBody(ref('Input')) })
  };
  swaggerDocument.paths[`/${path}/slug/{slug}`] = {
    get: operation('Consultar por slug', 200, { parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }] })
  };
  swaggerDocument.paths[`/${path}/{id}`] = {
    parameters: [idParameter],
    get: operation('Consultar por ID', 200),
    patch: operation('Actualizar campos', 200, { requestBody: jsonBody(ref('Update')) }),
    delete: operation('Borrar lógicamente', 204)
  };
  for (const [suffix, field, schema] of [
    ['is-active', 'isActive', { type: 'boolean' }],
    ['status', 'status', model === Route ? properties.status : { type: 'string', minLength: 1, maxLength: 50 }]
  ]) {
    swaggerDocument.paths[`/${path}/{id}/${suffix}`] = {
      parameters: [idParameter],
      patch: operation(`Cambiar ${field}`, 200, { requestBody: jsonBody({ type: 'object', additionalProperties: false, properties: { [field]: schema }, required: [field] }) })
    };
  }
  swaggerDocument.paths[`/${path}/{id}/restore`] = { parameters: [idParameter], patch: operation('Restaurar un documento borrado', 200) };
  if (associations) {
    const associationProperties = Object.fromEntries(associations.map((field) => [field, { ...properties[field], nullable: model === Route }]));
    swaggerDocument.paths[`/${path}/{id}/associations`] = {
      parameters: [idParameter],
      patch: operation('Actualizar asociaciones', 200, {
        requestBody: jsonBody({ type: 'object', additionalProperties: false, minProperties: 1, properties: associationProperties })
      })
    };
  }
}

const userProperties = {
  ...Object.fromEntries(Object.entries(swaggerDocument.components.schemas.UserInput.properties)
    .filter(([key]) => !['password', 'passwordHash'].includes(key))),
  accessibility: {
    type: 'object', additionalProperties: false, required: ['theme', 'fontScale', 'vision'],
    properties: {
      theme: { type: 'string', enum: ['light', 'dark'], default: 'light' },
      fontScale: { type: 'number', minimum: .9, maximum: 1.5, default: 1 },
      vision: { type: 'string', enum: ['standard', 'protanopia', 'deuteranopia', 'tritanopia', 'contrast'], default: 'standard' }
    }
  }
};
swaggerDocument.components.schemas.UserPublic = {
  type: 'object', properties: { ...userProperties, _id: idParameter.schema, slug: { type: 'string' }, createdAt: { type: 'string', format: 'date-time' } }
};
const userResponse = { description: 'Datos propios sin credenciales', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserPublic' } } } };
swaggerDocument.paths['/auth/login'] = {
  post: {
    tags: ['auth'], summary: 'Iniciar sesión', security: [],
    requestBody: jsonBody({ type: 'object', additionalProperties: false, required: ['password'], oneOf: [{ required: ['email'] }, { required: ['username'] }], properties: {
      email: { type: 'string', format: 'email', maxLength: 150 }, username: { type: 'string', minLength: 3, maxLength: 50, pattern: '^[a-z0-9_.-]+$' }, password: { type: 'string', format: 'password', minLength: 1, maxLength: 128 }
    } }),
    responses: { ...responses(200), 200: { description: 'Sesión iniciada', content: { 'application/json': { schema: {
      type: 'object', properties: {
        token: { type: 'string' }, tokenType: { type: 'string', example: 'Bearer' }, expiresIn: { type: 'string', example: '1h' },
        user: { $ref: '#/components/schemas/UserPublic' }
      }
    } } } } }
  }
};
swaggerDocument.paths['/auth/logout'] = {
  post: {
    tags: ['auth'], summary: 'Cerrar sesión revocando el JWT actual',
    description: 'Disponible para cualquier rol autenticado. Registra el hash del Bearer token en revoke_token hasta su caducidad. No requiere cuerpo. No cierra otras sesiones del usuario.',
    responses: { 204: { description: 'JWT revocado y sesión cerrada' }, 401: { description: 'Token ausente, inválido, caducado o revocado' }, 500: { description: 'No se pudo guardar la revocación' } }
  }
};
swaggerDocument.paths['/profile/me'] = {
  get: { tags: ['profile'], summary: 'Consultar el perfil de la sesión actual', description: 'Disponible para cualquier rol autenticado. El usuario se obtiene del JWT.', responses: { ...responses(200), 200: userResponse } },
  patch: {
    tags: ['profile'], summary: 'Actualizar datos personales propios sin cambiar permisos',
    description: 'Disponible para cualquier rol autenticado. Solo permite actualizar el perfil del usuario del JWT.',
    requestBody: jsonBody({ type: 'object', additionalProperties: false, minProperties: 1, properties:
      Object.fromEntries(['name', 'lastName', 'username', 'email', 'phone', 'url_image', 'accessibility'].map((key) => [key, userProperties[key]]))
    }),
    responses: { ...responses(200), 200: userResponse }
  }
};

addShopDocumentation(swaggerDocument);

export const setupSwagger = (app) => {
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
};
