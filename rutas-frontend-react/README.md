# Rutas — Frontend React

Frontend React + Vite conectado a la API REST de rutas.

## Requisitos
- Node.js 18+
- API ejecutándose en `http://localhost:3000`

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
VITE_API_URL=http://localhost:3000/api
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

La entrada es `/login`. Puedes acceder con email o nombre de usuario y contraseña. El backend debe tener configurado `JWT_SECRET`; el frontend utiliza únicamente `VITE_API_URL`.

`AuthProvider` recupera el perfil con `GET /profile/me` y mantiene la sesión en `sessionStorage` para conservarla al recargar la pestaña. El login usa `useAuth` para acceder a este contexto; los servicios no mantienen otra sesión. Todas las peticiones pasan por `services/api.js` y el interceptor `interceptors/bearerTokenInterceptor.js`, que añade `Authorization: Bearer <token>`. Ante un 401 limpia la sesión vigente; un 403 muestra el error de permisos sin borrarla. Al cerrar sesión se desmontan las pantallas privadas y sus datos.

El botón de cierre de sesión llama a `POST /auth/logout` y espera a que el backend guarde la revocación en `revoke_token` antes de eliminar el token local. Durante la petición se deshabilita el botón. Un fallo de red o un 500 muestra un error y conserva la sesión para reintentar; un 401 indica que la sesión ya no es válida y se limpia. La caducidad automática del JWT limpia la sesión local sin solicitar la revocación de un token ya caducado.

Las rutas se separan por permisos: `/login` es pública; `/profile` requiere una sesión comprobada mediante `AuthGuard`; los listados y formularios de rutas, usuarios, roles, categorías, ubicaciones, guías y variantes requieren además `AdminGuard`. Un usuario autenticado sin rol administrador es redirigido a su perfil si intenta entrar en administración. Si falta la sesión, se redirige al login conservando el destino. La raíz y las rutas desconocidas llevan a `/routes` para administradores y a `/profile` para los demás usuarios. No hay páginas de home ni shop implementadas.

`AdminLayout` monta `RoutesProvider` después de comprobar el rol: acceder al perfil o intentar entrar sin permiso no carga datos del catálogo administrativo. El menú de administración solo aparece para administradores. Las autorizaciones del backend siguen siendo la comprobación definitiva de cada endpoint.

Desde el enlace **Mi perfil** de la cabecera se accede a `/profile`. `pages/Profile.jsx` utiliza `useProfile` y `AuthContext`: carga los datos propios con `GET /profile/me` y guarda nombre, apellidos, usuario, correo, teléfono e imágenes con `PATCH /profile/me`. La respuesta guardada actualiza el contexto y la cabecera. El rol se muestra como información y no puede cambiarse desde el perfil. Los conflictos de correo o usuario y los errores de validación se muestran en el formulario.

El enlace de perfil muestra un avatar circular con la primera imagen válida de `url_image`. Si no hay imagen o no carga, muestra las iniciales. Al guardar las imágenes del perfil, el avatar se actualiza mediante `AuthContext`.

La creación y edición administrativa de usuarios envía `password`, nunca un hash calculado en el navegador. Deja la contraseña vacía al editar para conservarla.

Verificación: `npm test` comprueba credenciales, envío del token, expiración y respuestas 401/403; `npm run build` compila la aplicación.
