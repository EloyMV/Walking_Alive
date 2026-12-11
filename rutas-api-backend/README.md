# API REST de Rutas

API RESTful desarrollada con Node.js, Express y MongoDB para la gestión de rutas senderistas, estructurada en arquitectura de capas (`routes` -> `controllers` -> `services` -> `repositories` -> `models`).

## Requisitos Previos

- Node.js 22.12 o superior de la rama 22, o Node.js 24 o superior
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
  Requiere `SEED_PASSWORD` en `.env` (entre 8 y 128 caracteres). Esa contraseña común se guarda con Argon2id y una sal distinta para los seis usuarios de ejemplo, incluido `admin@walkingalive.local`. Si existe `eloymv`, conserva su cuenta y contraseña y le asigna el rol Administrador. El seed sustituye los demás datos; `npm run seed -- --dry-run` valida los ejemplos sin conectar ni modificar MongoDB. La validación del usuario conservado se realiza al ejecutar el seed real, antes de borrar datos.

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
| POST | `/api/auth/logout` | Usuario autenticado; revoca el Bearer token actual y devuelve 204 sin cuerpo |
| GET | `/api/profile/me` | Usuario autenticado; consulta su propio perfil |
| PATCH | `/api/profile/me` | Usuario autenticado; actualiza solo `name`, `lastName`, `username`, `email`, `phone`, `url_image` y `accessibility` |

El login devuelve `{ token, tokenType: "Bearer", expiresIn: "1h", user }`. Envía el token en `Authorization: Bearer <token>` en las llamadas privadas. En Swagger, usa el botón **Authorize**. El JWT contiene `userId`, `role`, caducidad, emisor y audiencia; solo se acepta la firma HS256 configurada.

El login acepta alternativamente `{ "username": "mi_usuario", "password": "tu contraseña" }`. `username` es opcional y único, se normaliza a minúsculas y admite de 3 a 50 letras sin acentos, números, puntos, guiones o guiones bajos. Los usuarios existentes sin ese campo siguen accediendo por email. Debe enviarse exactamente uno de `email` o `username`.

El logout persiste en la colección MongoDB `revoke_token`: almacena `tokenHash` (SHA-256, único), `userId`, `revokedAt` y `expiresAt`, sin guardar el JWT en texto plano. `authenticate` consulta esta colección en cada petición y rechaza con 401 los tokens revocados. El índice TTL elimina los registros caducados automáticamente; el JWT también se valida por fecha, sin depender del momento en que MongoDB haga la limpieza. Cada token nuevo incluye un `jti` aleatorio para mantener independientes las sesiones del mismo usuario. Los tokens anteriores sin `jti` siguen siendo compatibles y se pueden revocar por su hash.

`POST /api/auth/logout` no necesita cuerpo: solo utiliza el JWT del encabezado Authorization. Si no se puede guardar la revocación, devuelve 500 y el frontend conserva la sesión para reintentar. Un token ya revocado devuelve 401 y se elimina de la sesión local. La caducidad automática sigue cerrando la sesión local porque el JWT ya no es válido.

Todas las operaciones de los siete recursos administrativos, incluidas las consultas GET/HEAD, requieren sesión y rol `Administrador` (claim `administrador`). Los demás roles habilitados pueden consultar y actualizar su propio perfil y cerrar sesión. El login es público porque permite obtener el primer JWT. El usuario y su rol se comprueban en MongoDB en cada petición: una cuenta o rol eliminado, desactivado o con `status` distinto de `enabled` pierde el acceso. Un cambio de rol aplica inmediatamente, aunque el token se hubiera emitido antes.

Las credenciales incorrectas devuelven un error genérico 401. Un token ausente, inválido o caducado devuelve 401; un rol sin permisos devuelve 403; los datos inválidos, 400; un email duplicado, 409. El perfil toma el ID de la sesión y rechaza campos como `roleId`, `passwordHash`, `status`, `isActive` o IDs enviados por el cliente. Se reutiliza `User`, sin crear otra colección de perfiles.

Cada router de recursos (`userRoutes`, `roleRoutes`, `routeRoutes`, `categoryRoutes`, `locationRoutes`, `guideRoutes` y `variantRoutes`) aplica `router.use(authenticate, authorize('administrador'))`, así que mantiene su protección al montarlo desde cualquier aplicación Express. `app.js` solo los monta, sin duplicar los middlewares. `profileRoutes` exige `authenticate`; `authRoutes` lo aplica únicamente al logout y no restringe el rol. `profileRepository` comparte la colección de usuarios y permite escribir únicamente los datos personales y el slug generado por el servicio. `profileService` reutiliza las reglas de usuario para validar referencias, generar slugs y gestionar conflictos de email.

Después de `authenticate`, cualquier controlador o middleware de esa petición puede usar `req.user.userId`, `req.user.role` y `req.profile`. Este último contiene el perfil actual de MongoDB con su rol asociado y sin contraseñas. Por ejemplo:

```js
router.get('/mi-recurso', authenticate, (req, res) => {
  res.json({ nombre: req.profile.name, email: req.profile.email, rol: req.user.role });
});
```

`GET /api/profile/me` devuelve el `req.profile` cargado durante la autenticación sin repetir la consulta. `PATCH /api/profile/me` valida los campos, persiste a través del servicio y repositorio de perfil, y devuelve y actualiza `req.profile` con el resultado guardado. Este contexto pertenece únicamente a la petición actual; las siguientes peticiones vuelven a cargar los datos actualizados.

Al crear o editar usuarios como administrador, envía `password` para que el servicio calcule Argon2id. Por compatibilidad se sigue admitiendo `passwordHash` precalculado, pero no pueden enviarse ambos. Los hashes de ejemplo antiguos y otros valores que no sean hashes Argon2 válidos no permiten iniciar sesión: debe asignarse una contraseña desde el servicio o usarse el seed con `SEED_PASSWORD`. No hay comparación con contraseñas en texto plano ni registro público. Las contraseñas y sus hashes se excluyen de las respuestas, también en las relaciones y al serializar documentos.

El frontend envía el token Bearer para consumir estas rutas desde su cliente API centralizado y ofrece inicio de sesión, cierre de sesión y edición de perfil.

### Catálogo público (Shop)

La API de lectura `/api/shop` prepara las tres páginas del catálogo sin modificar los CRUD administrativos:

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/shop/home` | Categorías, ubicaciones y guías activos para los carruseles de Home |
| GET | `/api/shop/categories` | Categorías para la página principal |
| GET | `/api/shop/locations?categoryId=<id>` | Ubicaciones disponibles para filtrar esa categoría |
| GET | `/api/shop/products?categoryId=<id>` | Listado de productos de una categoría |
| GET | `/api/shop/products/:id` | Detalle del producto con sus variantes |
| GET | `/api/shop/products/slug/:slug` | El mismo detalle usando el slug |

Un producto es una **ruta existente**, no una colección nueva. Las consultas de Shop son públicas y de solo lectura: no requieren JWT, tampoco permiten crear, editar o restaurar registros. Los endpoints administrativos `/api/routes`, `/api/categories`, etc., siguen exigiendo autenticación y rol Administrador.

El controlador lee la query string desde `req.query`. El servicio recibe y valida esos `queryParams`, convierte distancias y paginación y comprueba rangos. El repositorio construye los filtros y agregaciones de MongoDB con una lista de campos permitidos; no pasa objetos del cliente directamente a MongoDB.

**Visibilidad:** solo se muestran categorías y ubicaciones con `status: published`, activas y no eliminadas. Los productos deben tener categoría publicada, `status: programado`, estar activos y no eliminados, y disponer de al menos una variante `available`, activa, no eliminada y con `capacity > 0`. Una ubicación asociada no publicable oculta el producto; las rutas antiguas con ubicación textual y sin `locationId` siguen visibles, pero no generan una opción de ubicación. Las categorías publicadas sin productos se devuelven igualmente. Los estados antiguos de rutas deben guardarse como `programado` para aparecer en Shop.

`GET /api/shop/home` devuelve `{ categories, locations, guides }` con cabecera `Cache-Control: no-store`. Categorías y ubicaciones deben ser publicadas, activas y no eliminadas; también se incluyen las que todavía no tienen rutas. Los guías deben estar disponibles, activos, no eliminados y asociados a una cuenta habilitada y activa. Solo se devuelven sus campos públicos, sin email, teléfono, licencia ni referencia al usuario. Los parámetros administrativos para incluir inactivos o eliminados se rechazan.

**Filtros de productos** (todos combinables y con límites incluidos):

- `categoryId` y `locationId`: ObjectId de categoría y ubicación.
- `minDistance` y `maxDistance`: distancia en kilómetros.
- `minPrice` y `maxPrice`: precio decimal de **una misma variante disponible**. Una ruta con variantes de 5 y 50 no coincide con un filtro entre 20 y 30.
- `currency`: moneda de las variantes, `EUR` por defecto; también se admite en detalle y opciones de ubicación. No se convierten ni mezclan monedas.
- `page` y `limit`: página desde 1, tamaño 12 por defecto y máximo 100.
- `sort`: `newest`, `price_asc`, `price_desc`, `distance_asc`, `distance_desc` o `title`. El orden por precio utiliza el precio mínimo disponible.

Ejemplo de listado:

```http
GET /api/shop/products?categoryId=<id>&locationId=<id>&minDistance=3&maxDistance=15&minPrice=10&maxPrice=40&currency=EUR&page=1&limit=12&sort=price_asc
```

La respuesta es `{ items: [...], priceRange: { min, max, currency }, pagination: { page, limit, total, totalPages, hasNextPage, hasPreviousPage } }`. Cada producto contiene `categoryId` y `locationId` con sus datos públicos, imágenes y `minPrice`, `maxPrice`, `currency` y `variantCount`. El rango y el contador resumen todas sus variantes vendibles en esa moneda, aunque un filtro de precio haya seleccionado solo algunas. El listado no incluye el array de variantes; el detalle sí lo devuelve en `variants`, ordenado por precio.

Los importes se comparan en MongoDB como Decimal128 y se devuelven como cadenas decimales para conservar su precisión. La respuesta no expone cuentas, contraseñas, emails, teléfonos de usuarios ni campos de borrado lógico. Un producto oculto o inexistente devuelve 404, y filtros inválidos, desconocidos, repetidos o invertidos devuelven 400.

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

La búsqueda pública acepta q (1 a 120 caracteres) en GET /api/shop/products. Busca texto literal en título, descripción y ubicación sin distinguir mayúsculas; se combina con los demás filtros antes de paginar.
### Recorridos por variante y ejemplos adicionales

Las variantes admiten `distanceKm`, `difficulty` (fácil, moderada o difícil) y `durationMinutes`. Se pueden crear y editar desde administración; omitirlos o usar `null` conserva la herencia de la ruta en la API pública. El detalle de Shop devuelve las métricas efectivas de cada variante. La distancia por sí sola no determina la dificultad: también depende del terreno y del recorrido.

El listado devuelve `priceRange: { min, max, currency }` para la barra de precio, calculado con variantes vendibles de la categoría, ubicación y búsqueda elegidas. El rango es independiente del propio filtro de precio, orden y página; si no hay variantes disponibles, sus límites son `null`. Se conservan los importes exactos en el servidor. El frontend ya no ofrece filtro u ordenación por kilómetros.

Los ejemplos compartidos están en `src/data/routeExamples.js`: 13 rutas y cuatro opciones por ruta (corta, clásica, clásica con transporte y ampliada). Los kilómetros, dificultades, duraciones y precios son datos de demostración.

Para incorporar únicamente las cinco rutas adicionales y completar variantes de ejemplos existentes, conservando los datos, cuentas, precios personalizados, bajas y estados:

```bash
npm run seed:add-routes -- --dry-run
npm run seed:add-routes
```

El script es idempotente: repetirlo no duplica rutas ni variantes ni restaura registros eliminados. `npm run seed -- --dry-run` valida el seed completo sin modificar datos; el seed normal mantiene su comportamiento de regeneración completa.
## API Gateway

El frontend usa el gateway en `http://localhost:3002/api`, que reenvía las peticiones a esta API en el puerto 3000. Las rutas, los middlewares de autenticación/autorización y la revocación de JWT siguen en este servicio. `GET /health` devuelve 200 si MongoDB está conectado y 503 si no lo está. Swagger se puede consultar desde `http://localhost:3002/docs/`; su URL de servidor `/api` utiliza el mismo origen desde el que se abre la documentación.
