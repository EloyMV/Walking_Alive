# WalkingAlive

Aplicación de rutas senderistas y turísticas con catálogo público, administración, perfil de usuario y cuatro asistentes de IA.

## Requisitos

- **Node.js 22.12 o superior de la rama 22, o Node.js 24 o superior**, y npm. La revisión local se ha realizado con Node.js 24.
- **MongoDB** local o Atlas. Los ejemplos usan `mongodb://127.0.0.1:27017/rutas_db`.
- Internet para fotografías, cartografía, previsión meteorológica y respuestas de Groq.

## Instalación desde una copia limpia

Desde la raíz del proyecto:

```powershell
npm ci
npm run install:all
```

Copia los ejemplos de configuración si todavía no tienes archivos `.env`:

```powershell
Copy-Item rutas-api-backend/.env.example rutas-api-backend/.env
Copy-Item backend-IA/.env.example backend-IA/.env
Copy-Item api-gateway/.env.example api-gateway/.env
Copy-Item rutas-frontend-react/.env.example rutas-frontend-react/.env
```

Si ya existen, conserva tus archivos `.env`. En `rutas-api-backend/.env`, configura:

- `MONGODB_URI`: dirección de tu base de datos.
- `JWT_SECRET`: secreto aleatorio de al menos 32 bytes. Puedes generarlo con `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
- `SEED_PASSWORD`: contraseña de demostración de entre 8 y 128 caracteres, que utilizarás para iniciar sesión con las cuentas del seed.

En `backend-IA/.env`, añade `GROQ_API_KEY` para utilizar los asistentes. El modelo se configura mediante `GROQ_MODEL`. Las claves se mantienen en el servidor y los `.env` están excluidos de Git.

### Datos de demostración

Para una base nueva, valida primero los ejemplos y después impórtalos:

```powershell
npm --prefix rutas-api-backend run seed -- --dry-run
npm --prefix rutas-api-backend run seed
```

**El seed sustituye los datos de las siete colecciones del catálogo y usuarios.** No lo ejecutes sobre una base que quieras conservar. Genera 3 roles, 6 usuarios, 3 categorías, 6 ubicaciones, 3 guías, 13 rutas y 52 variantes. Si ya existe `eloymv`, conserva su cuenta y contraseña y le asigna el rol Administrador.

Acceso de demostración del seed:

- Administrador: `admin@walkingalive.local` y el valor que hayas configurado en `SEED_PASSWORD`.
- Cliente: `clara@walkingalive.local` y esa misma contraseña.

`mongodb_rutas_json/` contiene una alternativa mínima para Compass, con siete colecciones relacionadas y las imágenes dentro de `url_image`. Su cuenta de demostración es independiente del seed; consulta [LEEME.txt](mongodb_rutas_json/LEEME.txt). No importes ambos conjuntos sobre la misma base.

## Arranque con un comando

Con MongoDB disponible y los `.env` configurados:

```powershell
npm run dev
```

Arranca los cuatro servicios en una terminal. Sus mensajes se identifican como `API`, `IA`, `GATEWAY` y `WEB`. Pulsa **Ctrl+C** para detenerlos. Si un comando termina, se detienen los demás; el frontend no cambia de puerto si el 4200 está ocupado.

| Servicio | Dirección | Función |
| --- | --- | --- |
| Frontend | http://localhost:4200 | React, navegación y formularios |
| API principal | http://localhost:3000 | Express, MongoDB, autenticación y catálogo |
| Backend IA | http://localhost:3001 | Tiempo, recomendaciones, chat y llegada |
| API Gateway | http://localhost:3002 | Entrada común a ambos servicios |
| Swagger | http://localhost:3002/docs/ | Documentación de la API |
| Comprobación de servicios | http://localhost:3002/health/ready | Disponibilidad de API y backend IA |

Cada carpeta también permite `npm run dev` de forma independiente. La única dirección de API que necesita el frontend es `VITE_API_URL=http://localhost:3002/api`; el cliente deriva los asistentes añadiendo `/ai`.

## Funcionamiento

- **Home (`/`)**: carruseles de categorías, ubicaciones y guías activos.
- **Explorar (`/shop`)**: búsqueda, categoría, destino, precio en intervalos de 0,25 €, ordenación, paginación y vistas de tarjetas o lista. Los filtros y la vista se conservan en la query string.
- **Details (`/shop/:slug`)**: imágenes, datos de la ruta y variantes con precio, kilómetros, dificultad, duración y transporte. Es un catálogo de consulta: no hay compras ni reservas.
- **Perfil (`/profile`)**: requiere sesión; permite editar los datos propios y las imágenes, y elegir la portada que se muestra como avatar.
- **Administración (`/routes`, `/users`, `/roles`, `/categories`, `/locations`, `/guides`, `/variants`)**: requiere sesión y rol Administrador. Incluye creación, edición, selección de claves ajenas, cambios de estado y disponibilidad, borrado lógico y restauración. Las tablas se adaptan al ancho disponible sin desplazamiento horizontal. Rutas añade búsqueda, filtros y calendario.
- **Accesibilidad**: tema claro u oscuro, tamaño de texto, paletas y movimiento reducido. Los ajustes de usuarios se guardan en su perfil; los de invitados, en el navegador.

El catálogo público excluye registros no publicables, desactivados o eliminados y sus relaciones no disponibles. Las rutas necesitan estado `programado` y al menos una variante vendible. La administración conserva los registros eliminados en gris y permite restaurarlos, respetando la integridad de las relaciones.

## Autenticación y permisos

La API utiliza **Argon2id y JWT**. Login admite email o username; el interceptor añade `Authorization: Bearer <token>` a las peticiones privadas. Los guards separan páginas públicas, perfil y administración; los middlewares del backend comprueban los permisos reales.

El perfil pertenece a `User`, sin otra colección duplicada. El cliente no puede cambiar sus permisos desde `/profile/me` y las respuestas no incluyen contraseñas ni hashes. Las imágenes se guardan como listas de URLs HTTP/HTTPS; roles no tiene imágenes.

Logout persiste el hash del JWT en `revoke_token`. `authenticate` comprueba la revocación, la caducidad y el estado actual de usuario y rol en cada petición. Un 401 limpia la sesión; un 403 conserva la sesión y muestra el error.

## Asistentes de Details

Los cuatro asistentes se agrupan en `rutas-frontend-react/src/IA/` y utilizan Groq desde `backend-IA`. Las peticiones pasan por el gateway sin enviar el JWT del usuario.

- **Tiempo**: previsión real de Open-Meteo para hoy y los siguientes 15 días, con resumen de IA cuando está disponible.
- **Recomendaciones**: elige entre variantes publicadas según nivel, presupuesto, duración y transporte.
- **Chat**: preguntas libres o sugeridas sobre la ruta y la variante seleccionada, con historial y reintento.
- **Cómo llegar**: mapa Leaflet de OpenStreetMap, enlace a Google Maps y ayuda para la llegada.

Las consultas de IA se hacen por acción del usuario. Sin clave o si falla Groq, se informa de ello; el tiempo conserva los datos meteorológicos disponibles y Maps conserva su enlace. No se inventan respuestas para ocultar un fallo del proveedor.

## Verificación

Con MongoDB disponible, desde la raíz:

```powershell
npm run check
```

Ejecuta las pruebas de los cuatro proyectos y compila el frontend para producción. También puedes ejecutar `npm test` y `npm run build` por separado. Las pruebas de persistencia crean y eliminan bases temporales con nombres propios; no utilizan `rutas_db`. `TEST_MONGODB_URI` permite indicar otra instancia de pruebas.

GitHub Actions repite las pruebas y la compilación con Node.js 24 y MongoDB al subir cambios a `main` o abrir una pull request. La comprobación no necesita claves reales de IA: las pruebas de proveedores utilizan respuestas simuladas.

Los archivos `package-lock.json` fijan las instalaciones reproducibles. No se incluyen dependencias, compilaciones ni claves privadas en Git.

## Arquitectura y documentación

```text
api-gateway/           Entrada Express y proxies de la API y la IA
rutas-api-backend/     Routes → controllers → services → repositories → models
backend-IA/            Rutas, agentes, prompts y repositorios de proveedores
rutas-frontend-react/  Pages, componentes, hooks, servicios, contextos y guards
mongodb_rutas_json/    Ejemplos mínimos en Extended JSON para Compass
```

Documentación específica: [API](rutas-api-backend/README.md), [backend IA](backend-IA/README.md), [gateway](api-gateway/README.md) y [frontend](rutas-frontend-react/README.md).
