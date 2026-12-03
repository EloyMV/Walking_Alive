# WalkingAlive

Proyecto para gestionar rutas senderistas y turísticas, con una API REST en Node.js y una interfaz en React.

## Estructura

- `api-gateway/`: punto de entrada Express en el puerto 3002 para la API principal y los asistentes IA.
- `rutas-api-backend/`: API con Express, Mongoose, validación con Zod y documentación Swagger.
- `backend-IA/`: servicio Express con asistentes de tiempo, recomendaciones, chat y acceso a la ruta en el puerto 3001.
- `rutas-frontend-react/`: aplicación React con Vite, React Router y formularios con React Hook Form.
- `mongodb_rutas_json/`: ejemplos de las ocho colecciones en formato MongoDB Extended JSON.

## Puesta en marcha

Necesitas Node.js compatible con la versión instalada de Vite y una instancia de MongoDB local o Atlas.

### Backend

```powershell
cd rutas-api-backend
npm install
Copy-Item .env.example .env
npm run dev
```

Configura `MONGODB_URI` en `.env`. La API se ejecuta por defecto en `http://localhost:3000` y Swagger está disponible en `http://localhost:3000/docs`.

### API Gateway

Arranca también `backend-IA` con `npm run dev` desde su carpeta. Después inicia el punto de entrada común en otra terminal:

```powershell
cd api-gateway
npm install
npm run dev
```

El gateway escucha en `http://localhost:3002`: `/api/*` se dirige a la API principal y `/api/ai/*` al backend IA. Swagger está disponible en `http://localhost:3002/docs/` y `GET /health/ready` comprueba ambos servicios. Consulta [api-gateway/README.md](api-gateway/README.md) para personalizar su configuración.
### Frontend

En otra terminal:

```powershell
cd rutas-frontend-react
npm install
Copy-Item .env.example .env
npm run dev
```

La aplicación está disponible en `http://localhost:4200`. La única variable de API, `VITE_API_URL`, apunta por defecto al gateway en `http://localhost:3002/api`. La API principal y el backend IA deben estar iniciados.

Para generar la versión de producción: `npm run build` desde la carpeta del frontend.

## Datos de ejemplo

El backend incluye un script de datos de prueba que se ejecuta con `npm run seed`. Revisa `seed.js` antes de ejecutarlo: puede sustituir datos existentes.

Los archivos de `mongodb_rutas_json/` se pueden importar desde MongoDB Compass siguiendo `LEEME.txt`. Los identificadores, fechas e importes usan ObjectId, Date y Decimal128. Las contraseñas y las rutas de imágenes son ejemplos.

## API de rutas

| Método | Ruta | Operación |
| --- | --- | --- |
| GET | `/api/routes` | Listar rutas |
| GET | `/api/routes?includeDeleted=true` | Listar rutas, incluidas las eliminadas mediante borrado lógico |
| GET | `/api/routes/:id` | Consultar una ruta |
| POST | `/api/routes` | Crear una ruta |
| PATCH | `/api/routes/:id` | Actualizar una ruta |
| PATCH | `/api/routes/:id/is-active` | Activar o desactivar una ruta con `{ "isActive": true/false }` |
| PATCH | `/api/routes/:id/status` | Cambiar el estado a `programado`, `en curso` o `finalizado` |
| DELETE | `/api/routes/:id` | Eliminar una ruta mediante borrado lógico |
| PATCH | `/api/routes/:id/restore` | Restaurar y activar una ruta eliminada |

El listado del frontend permite cambiar dificultad, estado y disponibilidad (`isActive`) directamente, y muestra descripción y fechas. Las rutas eliminadas permanecen visibles en gris y ofrecen la acción de restaurar. La creación y edición vuelven al listado al guardar.

## Gestión de todos los modelos

WalkingAlive incluye listados, creación y edición de rutas, roles, usuarios, categorías, ubicaciones, guías, variantes e imágenes. La navegación permite cambiar entre las ocho secciones.

Cada entidad tiene su servicio y hook. Los formularios cargan las relaciones mediante esos hooks y presentan un desplegable por clave ajena. Los estados respetan los valores propios de cada modelo. Desde los listados se puede cambiar el estado y la disponibilidad, eliminar mediante borrado lógico y restaurar; los registros eliminados siguen visibles en gris tras recargar.

Los siete modelos adicionales comparten los endpoints `GET /api/:entidad?includeDeleted=true`, `POST /api/:entidad`, `PATCH /api/:entidad/:id`, `PATCH /api/:entidad/:id/status`, `PATCH /api/:entidad/:id/is-active`, `DELETE /api/:entidad/:id` y `PATCH /api/:entidad/:id/restore`.

El modelo de usuario actual recibe `passwordHash`, no una contraseña en texto plano. El formulario lo solicita al crear y permite dejarlo vacío al editar para conservarlo; nunca muestra el hash guardado.

Las dependencias, los archivos `.env` y las compilaciones locales quedan excluidos del repositorio. Los archivos `.env.example` documentan la configuración necesaria.

## Asistente del tiempo

El servicio independiente [backend-IA](backend-IA/README.md) se inicia con `npm run dev` desde esa carpeta. Necesita la API principal en el puerto 3000 y `GROQ_API_KEY` en `backend-IA/.env` para generar los resúmenes; Open-Meteo proporciona la previsión real. Sin clave de Groq se muestran los datos meteorológicos y se indica que el resumen no está disponible.

Details permite consultar la fecha de salida o elegir otro día dentro del plazo de previsión. El frontend accede a los asistentes mediante el gateway en `http://localhost:3002/api/ai` y no recibe la clave de IA. Consulta el README del nuevo servicio para la configuración y las pruebas.

Details también incorpora un recomendador de variantes por nivel, presupuesto, duración y transporte, y un chat de preguntas sobre los datos públicos de la ruta. Ambos reutilizan Groq en backend-IA. Las opciones desactivadas quedan fuera del catálogo y el chat se reinicia al cambiar de variante.

El desplegable «Cómo llegar» incorpora un mapa Leaflet de OpenStreetMap y un cuarto asistente para preparar la llegada. El enlace de Google Maps abre las indicaciones al destino o punto de encuentro publicado, sin clave adicional. El mapa se carga al desplegarlo y la IA solo se consulta al pulsar su botón.
