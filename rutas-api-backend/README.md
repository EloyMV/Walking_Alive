# API REST de Rutas

API RESTful desarrollada con Node.js, Express y MongoDB para la gestión de rutas senderistas, estructurada en arquitectura de capas (`routes` -> `controllers` -> `services` -> `repositories` -> `models`).

## Requisitos Previos

- Node.js (v18 o superior)
- MongoDB ejecutándose localmente o una URI válida de MongoDB Atlas.

## Instalación y Configuración

1. Clonar o descomprimir el proyecto.
2. Instalar las dependencias:
   ```bash
   npm install
   ```
3. Configurar las variables de entorno creando un archivo `.env` basado en `.env.example`:
   ```bash
   cp .env.example .env
   ```

## Ejecución

Configura `JWT_SECRET` en `.env` con al menos 32 bytes aleatorios antes de iniciar el servidor. Puedes generar un valor con `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. No lo subas a Git. `JWT_EXPIRES_IN` admite duraciones como `30m`, `1h` o `7d` (por defecto `1h`).

- **Poblar datos de prueba (Seed):**
  ```bash
  npm run seed
  ```
  Requiere `SEED_PASSWORD` en `.env` (entre 8 y 128 caracteres). Esa contraseña se guarda con Argon2id para los seis usuarios de ejemplo, incluido `admin@walkingalive.local`. El seed sustituye los datos; `npm run seed -- --dry-run` valida sin conectar ni modificar MongoDB.

- **Iniciar en modo desarrollo:**
  ```bash
  npm run dev
  ```

- **Iniciar en modo producción:**
  ```bash
  npm start
  ```

## Documentación API

Con el servidor en marcha, la interfaz de **Swagger UI** está disponible en:
`http://localhost:3000/docs`

## Endpoints

### Autenticación y perfil

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | `/api/auth/login` | Público; cuerpo `{ "email": "admin@walkingalive.local", "password": "tu contraseña" }` |
| GET | `/api/profile/me` | Usuario autenticado; consulta su propio perfil |
| PATCH | `/api/profile/me` | Usuario autenticado; actualiza solo `name`, `lastName`, `email`, `phone` y `url_image` |

El login devuelve `{ token, tokenType: "Bearer", expiresIn: "1h", user }`. Envía el token en `Authorization: Bearer <token>` en las llamadas privadas. En Swagger, usa el botón **Authorize**. El JWT contiene `userId`, `role`, caducidad, emisor y audiencia; solo se acepta la firma HS256 configurada.

Todas las operaciones existentes de la API requieren sesión. La gestión de usuarios y roles, y las escrituras de los demás recursos, requieren el rol `Administrador` (claim `administrador`). Los demás roles habilitados pueden consultar el catálogo y gestionar su perfil. El usuario y su rol se comprueban en MongoDB en cada petición: una cuenta o rol eliminado, desactivado o con `status` distinto de `enabled` pierde el acceso. Un cambio de rol aplica inmediatamente, aunque el token se hubiera emitido antes.

Las credenciales incorrectas devuelven un error genérico 401. Un token ausente, inválido o caducado devuelve 401; un rol sin permisos devuelve 403; los datos inválidos, 400; un email duplicado, 409. El perfil toma el ID de la sesión y rechaza campos como `roleId`, `passwordHash`, `status`, `isActive` o IDs enviados por el cliente. Se reutiliza `User`, sin crear otra colección de perfiles.

`userRoutes` aplica `router.use(authenticate, authorize('administrador'))`, así que mantiene su protección al montarlo desde cualquier aplicación Express. `profileRepository` comparte la colección de usuarios y permite escribir únicamente los datos personales y el slug generado por el servicio. `profileService` reutiliza las reglas de usuario para validar referencias, generar slugs y gestionar conflictos de email.

Después de `authenticate`, cualquier controlador o middleware de esa petición puede usar `req.user.userId`, `req.user.role` y `req.profile`. Este último contiene el perfil actual de MongoDB con su rol asociado y sin contraseñas. Por ejemplo:

```js
router.get('/mi-recurso', authenticate, (req, res) => {
  res.json({ nombre: req.profile.name, email: req.profile.email, rol: req.user.role });
});
```

`GET /api/profile/me` devuelve el `req.profile` cargado durante la autenticación sin repetir la consulta. `PATCH /api/profile/me` valida los campos, persiste a través del servicio y repositorio de perfil, y devuelve y actualiza `req.profile` con el resultado guardado. Este contexto pertenece únicamente a la petición actual; las siguientes peticiones vuelven a cargar los datos actualizados.

Al crear o editar usuarios como administrador, envía `password` para que el servicio calcule Argon2id. Por compatibilidad se sigue admitiendo `passwordHash` precalculado, pero no pueden enviarse ambos. Los hashes de ejemplo antiguos y otros valores que no sean hashes Argon2 válidos no permiten iniciar sesión: debe asignarse una contraseña desde el servicio o usarse el seed con `SEED_PASSWORD`. No hay comparación con contraseñas en texto plano ni registro público. Las contraseñas y sus hashes se excluyen de las respuestas, también en las relaciones y al serializar documentos.

El frontend debe enviar el token Bearer para consumir ahora estas rutas; este cambio implementa únicamente el backend.

### Recursos existentes

Los recursos disponibles son `/api/roles`, `/api/users`, `/api/categories`, `/api/locations`, `/api/guides`, `/api/routes` y `/api/variants`. Las imágenes se guardan como `url_image` directamente en categorías, ubicaciones, guías, rutas y variantes; no existe un recurso independiente de imágenes.

Todos ofrecen estas operaciones (sustituye `:recurso` por el nombre correspondiente):

| Método | Ruta | Resultado |
| --- | --- | --- |
| GET | `/api/:recurso` | Listado con filtros por query, respuesta 200 |
| GET | `/api/:recurso/slug/:slug` | Consulta por slug, respuesta 200 |
| GET | `/api/:recurso/:id` | Consulta por ID, respuesta 200 |
| POST | `/api/:recurso` | Creación, respuesta 201 |
| PATCH | `/api/:recurso/:id` | Actualización parcial, respuesta 200 |
| PATCH | `/api/:recurso/:id/is-active` | Activación mediante `{ "isActive": true }` |
| PATCH | `/api/:recurso/:id/status` | Cambio de estado mediante `{ "status": "published" }` |
| PATCH | `/api/:recurso/:id/restore` | Restauración, respuesta 200 |
| DELETE | `/api/:recurso/:id` | Borrado lógico, respuesta 204 sin cuerpo; puede repetirse |

Usuarios, guías, rutas y variantes también ofrecen `PATCH /api/:recurso/:id/associations`. Acepta únicamente los campos de relación de la entidad, por ejemplo `{ "roleId": "<ObjectId>" }` para usuarios. Las referencias obligatorias no admiten `null`; las opcionales permiten desvincular con `null`.

Rutas, usuarios, categorías, ubicaciones, guías y variantes aceptan `url_image` como una lista de URLs HTTP/HTTPS, por ejemplo `{ "url_image": ["https://images.unsplash.com/photo-1551632811-561732d1e306"] }`. El valor vacío es `[]`; usar `[]` en un `PATCH` quita todas las imágenes. Los valores antiguos con una URL se leen como `[url]` y los `null` como `[]`. Las respuestas contienen solo URLs, sin el recurso o colección de imágenes.

Los cuerpos y filtros se validan antes de llegar al servicio. Los IDs o datos inválidos devuelven 400, los documentos o relaciones inexistentes 404 y los conflictos de unicidad 409. Los campos desconocidos, `slug` y los campos de auditoría se rechazan en los cuerpos HTTP.

Cada archivo `src/routes/*Routes.js` importa `z` de `zod`, define sus esquemas de parámetros, cuerpos y filtros y los aplica a cada endpoint con `validateRequest(schema)`. El middleware usa `safeParse` y entrega al controlador los datos ya validados y transformados. Las reglas de validación HTTP se mantienen dentro del archivo de rutas de su entidad.

Ejemplos de filtros: `/api/variants?routeId=<ObjectId>&includesTransport=false` y `/api/locations?isActive=true`. Los booleanos de las consultas deben ser `true` o `false`. Swagger en `/docs` contiene las operaciones, campos y filtros de cada recurso.

## Repositorios y pruebas

Las siete entidades del seed tienen repositorio en `src/repositories`. Los repositorios comparten `createRepository`, basado en el repositorio de rutas, con consultas por ID y slug, creación, actualización, borrado lógico, restauración y cambios de estado/actividad. Las relaciones se cargan excluyendo documentos borrados. Los campos de auditoría no se aceptan como datos de escritura.

En los repositorios, `findAll(filter)` permite filtrar por referencias, por ejemplo `variantRepository.findAll({ routeId })`. La validación de esquema se ejecuta al guardar; la generación de slugs y la validación de existencia de relaciones pertenecen al servicio.

Ejecuta `npm test` desde `rutas-api-backend`. Las pruebas requieren MongoDB en `127.0.0.1:27017`, o una URI mediante `TEST_MONGODB_URI`. Cada ejecución crea una base temporal independiente y la elimina al terminar. Comprueban los siete repositorios y la integración con RouteService. Para validar el seed sin modificar la base de datos: `npm run seed -- --dry-run`.

### Migrar portadas de la colección antigua

`npm run migrate:image-urls` realiza una simulación de lectura; no escribe ni borra datos. Para combinar las URLs HTTP/HTTPS activas de la colección antigua (prioriza `isCover`, luego `position`) con las ya guardadas en cada registro, ejecuta explícitamente `npm run migrate:image-urls -- --apply` con `MONGODB_URI` apuntando a la base que quieras migrar. Mantiene las URLs existentes, añade las que falten y no elimina la colección `images`. Esta migración no se ejecuta al iniciar el backend.

## Servicios

Cada entidad tiene un servicio exportado desde `src/services/<entidad>Service.js`. Los seis servicios de entidades de CRUD comparten `EntityService` para mantener las validaciones y las operaciones comunes.

| Servicio | Relaciones que valida |
| --- | --- |
| `roleService` | Sin referencias directas |
| `userService` | `roleId` obligatorio hacia un rol existente |
| `categoryService` | Sin referencias directas |
| `locationService` | Sin referencias directas |
| `guideService` | `userId` obligatorio hacia un usuario existente |
| `variantService` | `routeId` obligatorio hacia una ruta existente |

Los métodos siguen el patrón de rutas: `createUser`, `getAllUsers`, `getUserById`, `getUserBySlug`, `updateUser` y `deleteUser`, con los nombres correspondientes en cada servicio. También ofrecen `updateAssociations`, `changeStatus`, `changeIsActive`, `softDelete` y `restoreDelete`. Los slugs se generan automáticamente; los campos de auditoría se ignoran en los payloads. Los conflictos de email y SKU devuelven un error 409.

### Integridad referencial restrictiva

`src/services/referentialIntegrity.js` declara las siete relaciones una sola vez y centraliza las comprobaciones de referencias y dependencias inversas. Tanto `EntityService` como `RouteService` reutilizan estas reglas; los repositorios solo consultan o escriben datos.

| Dependiente | Referencia | Entidad relacionada | Obligatoria |
| --- | --- | --- | --- |
| Usuario | `roleId` | Rol | Sí |
| Guía | `userId` | Usuario | Sí |
| Variante | `routeId` | Ruta | Sí |
| Ruta | `categoryId` | Categoría | No |
| Ruta | `locationId` | Ubicación | No |
| Ruta | `guideId` | Guía | No |
| Ruta | `createdByUserId` | Usuario | No |

Crear, editar, activar y restaurar exige referencias existentes, con `isActive: true` y sin `deletedAt`. En ediciones parciales se valida el resultado completo, incluidas las referencias anteriores que no se envían en el parche. Las consultas de validación no usan `populate`, para conservar el ID real de una referencia eliminada. Las opcionales admiten `null` o ausencia; si se facilita un ID, debe cumplir la misma regla. El campo de texto `location` mantiene su compatibilidad cuando no hay `locationId`.

Eliminar o deshabilitar se bloquea si hay dependientes activos **o** no eliminados; por tanto, un dependiente inactivo pero no eliminado también bloquea. Solo un dependiente eliminado e inactivo deja de bloquear. Primero hay que eliminar o desvincular los dependientes; no hay borrados ni cambios en cascada. La regla también cubre `softDelete`, los alias públicos, `updateAssociations` y los parches con `isActive: false`. `deleteUser` y sus equivalentes mantienen la respuesta idempotente si el documento ya estaba borrado.

Los errores identifican el campo y la entidad de la relación: formato u obligatoriedad inválidos devuelven 400; referencias inexistentes o eliminadas, 404; referencias inactivas u operaciones bloqueadas por dependientes, 409. El frontend presenta esos mensajes mediante su manejo de errores existente. `status` conserva su significado y sigue siendo independiente de `isActive`.

Rutas, usuarios, categorías, ubicaciones, guías y variantes admiten `url_image` al crear o actualizar. Cada elemento debe ser una URL HTTP/HTTPS; `[]` quita todas las imágenes. No se admiten archivos ni existe una colección independiente.

`userService` calcula el hash al recibir `password` y conserva el contrato anterior de `passwordHash` precalculado para administradores. Las pruebas cubren Argon2id, JWT, autenticación, permisos, perfil, repositorios, servicios y peticiones HTTP reales a los siete recursos, con una base temporal independiente por archivo. Las pruebas HTTP del CRUD crean una sesión real de administrador y mantienen activos los middlewares de seguridad.
