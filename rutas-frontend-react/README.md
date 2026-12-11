# Rutas — Frontend React

Frontend React + Vite conectado a la API REST de rutas.

## Requisitos
- Node.js 22.12 o superior de la rama 22, o Node.js 24 o superior.
- API Gateway ejecutándose en `http://localhost:3002`, con la API principal en el puerto 3000 y el backend IA en el 3001.

## Instalación

```bash
npm install
copy .env.example .env
npm run dev
```

La aplicación queda disponible en `http://localhost:4200`.

## API

Por defecto:

```env
VITE_API_URL=http://localhost:3002/api
```

## Estructura

```text
src/
  components/   # DataTable, ErrorBoundary, ErrorState, Skeleton
  context/
  features/
    routes/     # Formulario reutilizable y esquema Zod
  hooks/
  pages/
  routes/
  services/     # API y servicios por dominio
  utils/        # Gestión de errores y SweetAlert
```

El router carga las páginas de forma diferida. El formulario de rutas se comparte entre creación y edición y valida los datos con Zod.

## Inicio de sesión y perfil

La entrada pública es `/`; el inicio de sesión está en `/login`. Puedes acceder con email o nombre de usuario y contraseña. El backend debe tener configurado `JWT_SECRET`; el frontend utiliza únicamente `VITE_API_URL`.

`AuthProvider` recupera el perfil con `GET /profile/me` y mantiene la sesión en `sessionStorage` para conservarla al recargar la pestaña. El login usa `useAuth` para acceder a este contexto; los servicios no mantienen otra sesión. Todas las peticiones pasan por `services/api.js` y el interceptor `interceptors/bearerTokenInterceptor.js`, que añade `Authorization: Bearer <token>`. Ante un 401 limpia la sesión vigente; un 403 muestra el error de permisos sin borrarla. Al cerrar sesión se desmontan las pantallas privadas y sus datos.

El botón de cierre de sesión llama a `POST /auth/logout` y espera a que el backend guarde la revocación en `revoke_token` antes de eliminar el token local. Durante la petición se deshabilita el botón. Un fallo de red o un 500 muestra un error y conserva la sesión para reintentar; un 401 indica que la sesión ya no es válida y se limpia. La caducidad automática del JWT limpia la sesión local sin solicitar la revocación de un token ya caducado.

Las rutas se separan por permisos: `/login` es pública; `/profile` requiere una sesión comprobada mediante `AuthGuard`; los listados y formularios de rutas, usuarios, roles, categorías, ubicaciones, guías y variantes requieren además `AdminGuard`. Un usuario autenticado sin rol administrador es redirigido a su perfil si intenta entrar en administración. Si falta la sesión, se redirige al login conservando el destino. La raíz muestra Home para cualquier visitante. Las rutas desconocidas muestran una página 404 con acceso al inicio. Tras iniciar sesión sin destino previo, los administradores van a `/routes` y los demás usuarios a Home.

`AdminLayout` monta `RoutesProvider` después de comprobar el rol: acceder al perfil o intentar entrar sin permiso no carga datos del catálogo administrativo. El menú de administración solo aparece para administradores. Las autorizaciones del backend siguen siendo la comprobación definitiva de cada endpoint.

Desde el enlace **Mi perfil** de la cabecera se accede a `/profile`. `pages/Profile.jsx` utiliza `useProfile` y `AuthContext`: carga los datos propios con `GET /profile/me` y guarda nombre, apellidos, usuario, correo, teléfono e imágenes con `PATCH /profile/me`. La respuesta guardada actualiza el contexto y la cabecera. El rol se muestra como información y no puede cambiarse desde el perfil. Los conflictos de correo o usuario y los errores de validación se muestran en el formulario.

El enlace de perfil muestra un avatar circular con la primera imagen válida de `url_image`. Si no hay imagen o no carga, muestra las iniciales. Al guardar las imágenes del perfil, el avatar se actualiza mediante `AuthContext`.

La creación y edición administrativa de usuarios envía `password`, nunca un hash calculado en el navegador. Deja la contraseña vacía al editar para conservarla.

Verificación: `npm test` comprueba credenciales, envío del token, expiración y respuestas 401/403; `npm run build` compila la aplicación.

## Catálogo público

- Home (`/`): carruseles de categorías, ubicaciones y guías activos, y búsqueda.
- Shop (`/shop`): rutas por categoría, destino y precio, con ordenación y paginación.
- Details (`/shop/:slug`): datos de la ruta, variantes disponibles y carrusel de imágenes. Cada opción puede tener sus kilómetros, dificultad y duración; la cabecera y la información cambian al seleccionarla. Es un catálogo de consulta; no implementa compras ni reservas.

`shopService` consume únicamente `/api/shop`, sin JWT. `useRoutes` carga el catálogo, sus opciones de filtros y el detalle; cancela solicitudes anteriores al navegar para evitar resultados desfasados. El antiguo hook administrativo se llama ahora `useAdminRoutes` y conserva `RoutesContext`.

`useFilters` utiliza la URL como fuente de los filtros: `q`, `categoryId`, `locationId`, `minPrice`, `maxPrice`, `sort`, `page`, `limit` y `currency`. Se pueden compartir enlaces, recargar y usar Atrás/Adelante sin perder los filtros. Cambiar un filtro reinicia la página; cambiar de categoría limpia el destino. Buscar se aplica al enviar el formulario. Categoría, destino y ordenación actualizan la query string al seleccionarlos; la barra de precio tiene dos extremos y campos para introducir importes, avanza en intervalos de 0,25 € y actualiza la URL automáticamente tras una pausa de 350 ms. Sus límites se obtienen de las variantes disponibles para categoría, destino y búsqueda; no se recortan al aplicar el propio precio.

Los componentes `Search`, `Select`, `Pagination`, `Carousel`, `CollectionCarousel`, `CatalogFilters` y `RouteCard` comparten la estética de WalkingAlive con estilos acotados en `shop.css`. El carrusel permite elegir imágenes con flechas y miniaturas, sin reproducción automática. Las imágenes ausentes o con errores muestran una alternativa visual. `PriceRangeFilter` permite ajustar el precio arrastrando sus dos extremos, con teclado o escribiendo los importes. El listado muestra el número de opciones, sin una dificultad o distancia fija; los enlaces antiguos con filtros por kilómetros se limpian automáticamente.

Home consume `GET /api/shop/home` sin caché: solo recibe categorías y ubicaciones publicadas activas y no eliminadas, y guías disponibles activos cuya cuenta sigue habilitada. Los carruseles permiten navegar con flechas, teclado o desplazamiento táctil. Las categorías y ubicaciones enlazan a Shop con su filtro en la URL. Al volver a Home o recuperar el foco de la pestaña se consultan de nuevo los datos para reflejar las desactivaciones del administrador.

Home, Shop y Details son públicas. Perfil requiere `AuthGuard`; administración requiere además `AdminGuard`. El proveedor y las peticiones de administración solo se montan al entrar con un administrador.

`npm test` incluye pruebas de filtros, navegación mediante query strings, rangos exactos y peticiones públicas sin afectar la sesión privada.

## Vistas y filtros de administración

Shop permite alternar tarjetas y lista; la vista se conserva en la URL mediante `view`. Estos parámetros de presentación nunca se envían al endpoint público.

El dashboard de rutas (`/routes`) reutiliza búsqueda, categoría, destino, precio, ordenación y paginación, y añade filtros de estado, disponibilidad y borrado lógico. Filtra los conjuntos completos de rutas y variantes ya cargados mediante servicios protegidos; el precio se calcula con variantes no eliminadas de la moneda seleccionada, incluidas las desactivadas para poder administrarlas. Los dos límites de precio deben cumplirse en una misma variante. Las tablas agrupan información, gestión y acciones en columnas adaptables. En pantallas pequeñas las celdas se apilan con sus etiquetas, manteniendo editar, eliminar y restaurar dentro del ancho visible.

Administración ofrece tabla, tarjetas, lista y calendario. El calendario es exclusivo de `AdminGuard`, conserva `view=calendar` y `month=AAAA-MM` en la URL y aplica todos los filtros sin limitarse a la página actual. Agrupa por fecha de salida en horario de Madrid, enlaza a edición y separa las rutas sin fecha. Tabla, tarjetas y lista conservan las acciones de estado, dificultad, disponibilidad, borrado lógico y restauración.

## Accesibilidad

El botón **Accesibilidad** está disponible en toda la aplicación, también en login. Abre un diálogo manejable con teclado y permite activar el modo oscuro con un interruptor; ajustar la letra entre 90 % y 150 %; y utilizar paletas para protanopia, deuteranopia, tritanopia o alto contraste. Las fotografías se conservan y los estados mantienen sus etiquetas de texto.

`AccessibilityProvider`, dentro de `AuthProvider`, carga los ajustes de `profile.accessibility` al iniciar sesión y los guarda automáticamente mediante `PATCH /profile/me`. El backend valida tema, tamaño de letra y paleta, y solo permite modificar los ajustes de la cuenta autenticada. Las escrituras se ordenan y terminan antes de cerrar sesión; si fallan, el panel ofrece reintentar. Los invitados tienen ajustes independientes en `localStorage` (`walkingalive.accessibility.guest`), que se recuperan al salir de la cuenta. La aplicación respeta la preferencia de movimiento reducido del dispositivo. Las pruebas cubren filtros administrativos, persistencia de parámetros de vista, rangos de precio, fechas del calendario y validación de preferencias.

## Organización del frontend IA

Los cuatro asistentes se agrupan en `src/IA`. Cada módulo contiene su componente, hook, servicio, estilos y utilidades propias. Los componentes generales (`Select`, `ErrorState`) siguen en `src/components` y las pruebas siguen en `test`.

```text
src/IA/
├── weather/          # Tiempo: RouteWeather, useWeather, weatherService, weatherFormat y CSS
├── recommendations/  # Recomendaciones: componente, hook, servicio y CSS
├── chat/             # Conversación: RouteChat, useRouteChat, chatService y CSS
├── maps/             # Ubicación: RouteMaps, RouteMap, useMaps, mapsService, utilidades y CSS
├── aiApi.js          # Cliente HTTP compartido del backend IA
├── useAiRequest.js   # Carga, errores y cancelación compartidos
└── assistants.css    # Estilos comunes de los asistentes
```
## Previsión del tiempo en Details

`RouteWeather` muestra el bloque meteorológico de la ruta y de la variante seleccionada. `useWeather` cancela las consultas anteriores al cambiar la fecha, la variante o abandonar la página. `weatherService` llama únicamente al servicio público `backend-IA` con slug, fecha, variante y moneda, sin enviar el JWT.

La dirección se configura una sola vez con `VITE_API_URL` (por defecto `http://localhost:3002/api`). `src/config/api.js` deriva la ruta de IA añadiendo `/ai`; ya no se utiliza `VITE_AI_API_URL`. La clave `GROQ_API_KEY` vive solo en `backend-IA/.env`.

La consulta se inicia al pulsar **Consultar previsión**. Se muestran datos reales de Open-Meteo y, cuando está disponible, un resumen de Groq. Las fechas fuera del plazo de previsión no se sustituyen por hoy; el usuario puede elegir otro día. Una respuesta antigua se retira al cambiar la selección. Los fallos meteorológicos no cierran la sesión privada.

## Recomendaciones y chat de Details

RouteRecommendations utiliza useRecommendations y recommendationService para consultar preferencias de nivel, presupuesto, duración y transporte. La elección devuelta por el servidor se puede aplicar con Elegir esta opción; se actualiza la variante seleccionada. Cambiar preferencias cancela la consulta y retira una recomendación anterior.

RouteChat utiliza useRouteChat y chatService. Incluye preguntas libres y sugeridas, historial, reintento de mensajes fallidos y Borrar conversación. Enter envía el mensaje y Mayús + Enter permite otra línea. Si falla el envío se conserva el borrador. La conversación se reinicia al cambiar de variante; una respuesta cancelada no se incorpora al nuevo contexto.

Los servicios de asistentes utilizan aiApi.js para realizar peticiones públicas al gateway en `/api/ai`, que las reenvía a backend-IA. Recomendaciones y chat comparten useAiRequest para gestionar carga, errores y cancelación. Las consultas comienzan solo por una acción del usuario, no al abrir Details. La clave de Groq se mantiene en el servidor.

## Cómo llegar: Leaflet y Google Maps

`RouteMaps` añade un desplegable compacto debajo de los datos de ubicación de Details. `RouteMap` y Leaflet se cargan de forma diferida al abrirlo, con un marcador de la ubicación, controles de zoom y atribución de OpenStreetMap. La rueda sigue desplazando la página, sin cambiar el zoom del mapa. El mapa no dibuja el recorrido de senderismo.

`useMaps` y `mapsService` consultan `POST /api/ai/maps/:slug` a través del gateway mediante el cliente público de IA, sin JWT. El visitante elige coche, a pie, bicicleta o transporte público y puede pedir un breve resumen de llegada. El enlace «Cómo llegar en Google Maps» funciona también sin IA y no necesita una clave de Google Maps. No se pide ni envía la ubicación del visitante; Google Maps permite elegir el origen al abrir las indicaciones.

Cambiar de variante o modo, cerrar el bloque o abandonar Details cancela las respuestas pendientes. Si faltan coordenadas se conserva la búsqueda por dirección y no se inventa un marcador. Si falla el proveedor de IA o las teselas, el enlace al destino sigue disponible. El bloque respeta el tema y las paletas de accesibilidad; la cartografía conserva sus colores originales.
