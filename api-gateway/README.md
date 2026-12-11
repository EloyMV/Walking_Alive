# WalkingAlive · API Gateway

Punto de entrada Express en **http://localhost:3002** para el frontend. Reenvía las peticiones a la API principal (3000) o al backend IA (3001); no guarda datos ni necesita las claves de JWT o Groq.

```text
Frontend :4200
     │
     └── API Gateway :3002
           ├── /api/*       → rutas-api-backend :3000/api/*
           ├── /api/ai/*    → backend-IA :3001/api/*
           └── /docs/*      → rutas-api-backend :3000/docs/*
```

La regla de IA se evalúa antes que `/api`. Los parámetros de búsqueda, slugs, métodos, cuerpos y códigos HTTP se conservan. El gateway transmite los cuerpos originales sin ejecutar `express.json()` ni reintentar escrituras.

## Arranque

Requiere Node.js 22.12 o superior de la rama 22, o Node.js 24 o superior. Arranca la API principal y el backend IA; después, desde esta carpeta:

```powershell
npm install
# Solo en la primera instalación, si quieres personalizar los valores por defecto:
Copy-Item .env.example .env
npm run dev
```

Para ejecutar sin vigilancia de archivos: `npm start`. La configuración por defecto funciona también sin `.env`.

En `rutas-frontend-react/.env` basta una variable:

```env
VITE_API_URL=http://localhost:3002/api
```

Reinicia Vite si ya estaba iniciado. `src/config/api.js` comparte la dirección entre el cliente privado y los asistentes; ya no se utiliza `VITE_AI_API_URL`.

## Configuración

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `PORT` | `3002` | Puerto del gateway |
| `HOST` | `127.0.0.1` | Interfaz de escucha |
| `CORS_ORIGINS` | `http://localhost:4200,http://127.0.0.1:4200` | Orígenes permitidos, separados por comas |
| `API_TARGET` | `http://127.0.0.1:3000` | Origen de la API principal, sin `/api` |
| `AI_TARGET` | `http://127.0.0.1:3001` | Origen del backend IA, sin `/api` |
| `API_TIMEOUT_MS` | `15000` | Espera máxima de respuesta de la API |
| `AI_TIMEOUT_MS` | `45000` | Espera de los asistentes, inferior al límite de 50 segundos del frontend |
| `HEALTH_TIMEOUT_MS` | `2000` | Espera de cada comprobación de disponibilidad |

Los destinos se fijan en la configuración del servidor, no en parámetros del cliente. Se rechazan URLs con credenciales, rutas o bucles hacia el puerto local del gateway. En despliegues con otros hosts, ajusta los destinos y los orígenes permitidos; los puertos internos se administran en la red del despliegue.

## Rutas y autenticación

| Ruta pública | Destino |
| --- | --- |
| `/api/auth/login` y `/api/auth/logout` | Autenticación de la API principal |
| `/api/profile/me` | Perfil y accesibilidad de la cuenta autenticada |
| `/api/shop/*` | Catálogo público y sus filtros |
| `/api/routes`, `/api/users`, `/api/roles`, etc. | Administración, con los permisos existentes |
| `/api/ai/weather/:slug` | Tiempo |
| `/api/ai/recommendations/:slug` | Recomendaciones |
| `/api/ai/chat/:slug` | Chat |
| `/api/ai/maps/:slug` | Asistente de acceso y Google Maps |
| `/docs/` | Swagger de la API, usando `/api` en este mismo origen |

El Bearer token se reenvía a la API principal, donde se mantienen `authenticate`, `authorize` y la comprobación de tokens revocados. No se duplica la validación del JWT en el gateway. En las peticiones de IA se retiran `Authorization` y cookies, aunque las envíe el cliente por error.

CORS se decide en el gateway. Las cabeceras CORS de los servicios internos no amplían los orígenes permitidos. Se asigna `X-Request-Id` y se sobrescriben las cabeceras de IP reenviada recibidas del cliente. El backend IA confía por defecto solo en el proxy local mediante `TRUST_PROXY=loopback`, para mantener sus límites por IP. Si el gateway está en otra máquina, configura la IP o subred concreta en `backend-IA/.env`.

El backend IA continúa consultando el catálogo directamente por su URL interna: no pasa por el gateway para llamar a otro servicio.

## Salud y errores

- `GET /health`: confirma que el gateway está arrancado.
- `GET /health/ready`: devuelve 200 cuando ambos servicios responden correctamente; devuelve 503 con `status=degraded` si uno falla. La API principal comprueba también su conexión a MongoDB.
- Un servicio inalcanzable devuelve **502** con `SERVICE_UNAVAILABLE`.
- Un servicio que supera su tiempo de espera devuelve **504** con `GATEWAY_TIMEOUT`.
- Los errores de los servicios (401, 403, 400, 404, 429, etc.) se mantienen, junto con sus cuerpos y cabeceras relevantes. Los errores generados por el proxy incluyen el identificador de petición sin exponer direcciones internas ni trazas.

## Estructura y pruebas

`src/config` valida la configuración; `src/proxies` gestiona el proxy; `src/routes` decide los destinos; `src/controllers` expone el estado de salud; `src/middlewares` asigna la traza y maneja errores.

```powershell
npm test
```

Las pruebas arrancan servidores HTTP temporales y cubren métodos, JWT, cuerpos, query strings, los cuatro asistentes, permisos devueltos por los servicios, CORS, IP reenviada, Swagger, salud, servicio caído y timeout. No requieren MongoDB ni claves de IA.
