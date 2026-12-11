# WalkingAlive · Backend IA

Servicio Express independiente en el puerto **3001** con cuatro asistentes de Details: tiempo, recomendaciones, preguntas y acceso a la ruta. Reutilizan **Groq** y el catálogo público; el tiempo consulta además **Open-Meteo**. No tiene base de datos propia.

## Arranque

Requiere Node.js 22.12 o superior de la rama 22, o Node.js 24 o superior y el catálogo de WalkingAlive funcionando en el puerto 3000.

1. Instala las dependencias con npm install.
2. Copia .env.example a .env si todavía no existe.
3. Crea una clave en https://console.groq.com/keys y configura GROQ_API_KEY en .env.
4. Ejecuta npm run dev; para arrancar sin modo de desarrollo, npm start.

El archivo .env está excluido de Git. La clave se utiliza únicamente en este servidor, nunca en variables VITE ni en el navegador. Después de cambiar .env, reinicia el proceso.

Configuración:

| Variable | Valor por defecto | Uso |
| --- | --- | --- |
| PORT | 3001 | Puerto independiente |
| HOST | 127.0.0.1 | Interfaz de escucha local |
| TRUST_PROXY | loopback | Proxy local autorizado para resolver la IP del cliente; usa la IP/subred concreta si el gateway está en otro host |
| CORS_ORIGINS | http://localhost:4200,http://127.0.0.1:4200 | Orígenes del frontend, separados por comas |
| CATALOG_API_URL | http://localhost:3000/api | Catálogo público existente |
| GROQ_API_KEY | Vacía | Clave de Groq |
| GROQ_MODEL | openai/gpt-oss-20b | Modelo alojado en Groq; configurable |

El nombre del modelo contiene el prefijo openai porque es un modelo abierto de esa familia, pero las peticiones se realizan a Groq y utilizan su clave. ChatGPT Plus y el uso de la API de OpenAI son servicios separados; esta integración no requiere una suscripción de ChatGPT ni una clave de OpenAI.

## API

GET /health comprueba el arranque y devuelve status, service y aiConfigured. No devuelve claves.

POST /api/weather/:slug recibe un JSON como este:

    {
      "date": "2026-11-27",
      "variantId": "aaaaaaaaaaaaaaaaaaaaaaaa",
      "currency": "EUR"
    }

La fecha y la variante son opcionales: se utilizan la salida programada y la primera variante disponible; si la ruta no tiene fecha, se utiliza hoy. La moneda por defecto es EUR.

El cliente envía únicamente slug, fecha, variante y moneda. El servidor obtiene las coordenadas y el contexto de la variante desde GET /api/shop/products/slug/:slug. No acepta prompts, coordenadas, URLs ni campos adicionales del navegador.

La respuesta contiene:

- status: available o unavailable.
- route: slug, título, variante y nombre de la variante.
- date, scheduledDate, location y range: fecha consultada, salida, destino y plazo disponible.
- forecast: previsión diaria real, unidades explícitas, fuente y valores ausentes conservados como null.
- analysis: estado y texto generado, separado de los datos meteorológicos.
- fetchedAt: hora de consulta en UTC.

Si faltan coordenadas o la fecha queda fuera del periodo disponible, devuelve status=unavailable con reason y message, sin consultar a Groq ni a Open-Meteo. No sustituye una salida lejana por el tiempo de hoy.

Si falta la clave o Groq falla, devuelve la previsión real y analysis.status=unavailable. No simula una respuesta de IA. Si falla el catálogo o la API meteorológica, devuelve un error 502. Rutas o variantes no disponibles devuelven 404; datos inválidos, 400; exceso de consultas, 429.

## Flujo del agente

1. El controller valida el slug y el JSON con Zod.
2. La service comprueba que la ruta y la variante siguen disponibles en el catálogo público.
3. El agente envía a Groq el prompt de src/prompts/weatherPrompt.js y un contexto reducido: destino, fecha y métricas de la variante.
4. Groq solicita la herramienta get_route_weather. La aplicación valida el nombre y la fecha antes de ejecutarla; las coordenadas están fijadas por el servidor.
5. weatherRepository consulta Open-Meteo para ese día y destino, en horario de Madrid, con °C, km/h y mm.
6. El resultado real vuelve a Groq como mensaje de herramienta para producir un resumen breve en español. Se bloquea otra ronda de herramientas.
7. La respuesta pública conserva los datos y el resumen por separado.

El prompt prohíbe inventar cifras, condiciones del terreno, horarios o alertas, y trata los nombres del catálogo como datos. El agente solo tiene una herramienta meteorológica: no modifica rutas, cuentas ni reservas.

La previsión cubre hoy y los siguientes 15 días. Los valores son diarios de un punto del destino, no de cada tramo del recorrido. La fuente se muestra en el frontend.

## Caché y límites

Se agrupan consultas simultáneas iguales y se conservan hasta 100 respuestas en memoria durante 10 minutos. Si la IA falla temporalmente, el resultado se conserva solo 30 segundos para permitir reintentar. El catálogo se consulta antes de reutilizar la caché para reflejar las bajas y desactivaciones.

El endpoint permite 20 peticiones por IP cada 15 minutos. El estado y la caché pertenecen al proceso actual; el endpoint de salud queda fuera de ese límite. Los errores no devuelven respuestas internas de los proveedores ni claves.

## Frontend

Details incorpora RouteWeather, useWeather y weatherService. El usuario elige el día y pulsa Consultar previsión. Cambiar fecha o variante cancela la consulta anterior y retira su resultado. No se realizan llamadas a IA automáticamente al abrir Details.

El frontend llama al API Gateway en `http://localhost:3002/api/ai`. El gateway retira el prefijo `/ai` y reenvía la petición a este servicio en el puerto 3001. Las peticiones son públicas y no llevan el JWT de la sesión administrativa. Solo se configura `VITE_API_URL` en el frontend.

## Verificación

npm test ejecuta pruebas sin claves reales ni consumo de Groq: incluye validación, fechas, coordenadas cero, flujo completo de herramientas con proveedores simulados, errores, caché, CORS y límites.

Documentación utilizada:

- https://console.groq.com/docs/tool-use/local-tool-calling
- https://console.groq.com/docs/model/openai/gpt-oss-20b
- https://open-meteo.com/en/docs

## Recomendador de variantes

POST /api/recommendations/:slug recibe currency y preferences:

    {
      "currency": "EUR",
      "preferences": {
        "experience": "beginner",
        "maxPrice": "40.00",
        "maxDurationMinutes": 180,
        "transport": "any"
      }
    }

experience admite beginner (solo fácil), intermediate (hasta moderada) y advanced (cualquier dificultad conocida). transport admite any, included y not_included. Presupuesto y duración son opcionales; un presupuesto cero es válido.

La service recupera las variantes disponibles de la moneda elegida y aplica todos los límites antes de llamar a Groq. Los precios se comparan como decimales exactos, sin redondeos. Si no hay coincidencias devuelve status=no_match sin consumir IA. Los datos desconocidos no se convierten en cero ni en una dificultad fácil.

El agente usa get_matching_variants, una herramienta sin argumentos que solo devuelve las candidatas verificadas. La respuesta JSON del modelo se valida: variantId debe pertenecer a ese conjunto. El cliente recibe status=recommended, variant y explanation; no utiliza un precio ni unas métricas inventadas por la IA. El botón Elegir esta opción actualiza los radios, el carrusel y la información de Details.

## Chat sobre la ruta

POST /api/chat/:slug recibe currency, variantId opcional, message (hasta 1000 caracteres) e history opcional:

    {
      "currency": "EUR",
      "variantId": "aaaaaaaaaaaaaaaaaaaaaaaa",
      "message": "¿Esta opción incluye transporte?",
      "history": [
        { "role": "user", "content": "¿Cuánto dura?" },
        { "role": "assistant", "content": "La opción corta dura 60 minutos." }
      ]
    }

El historial admite como máximo cuatro parejas completas de preguntas y respuestas (8 mensajes, hasta 1500 caracteres cada uno). Se rechazan roles system, herramientas, campos ajenos y conversaciones con orden incorrecto. El historial es contexto conversacional y no una fuente de hechos.

Cada pregunta consulta de nuevo la ruta pública y la variante actual. get_route_information devuelve solo campos permitidos: descripción, destino, punto de encuentro, fecha, material y variantes con sus precios y métricas. Nunca se envía al modelo el documento completo, identificadores de cuentas, emails, teléfonos ni hashes.

El prompt limita las respuestas a la ruta actual. Si no constan políticas de mascotas, accesibilidad, cancelación u otros datos, indica que deben confirmarse con la organización. Para previsiones actuales dirige al bloque del tiempo. No puede reservar, comprar ni modificar datos.

La respuesta contiene answer, variantId y routeSlug. El frontend muestra el texto de forma segura sin interpretar HTML, mantiene hasta 20 mensajes visibles y envía solo las cuatro últimas parejas al modelo. Cambiar de ruta o variante reinicia el chat; Borrar conversación cancela una respuesta pendiente.

## Configuración y límites de los nuevos asistentes

Ambos reutilizan GROQ_API_KEY, GROQ_MODEL y la conexión existente; no necesitan nuevas claves ni dependencias. Sin clave devuelven 503 y AI_NOT_CONFIGURED, sin simular respuestas. Un resultado de IA inválido devuelve 502; una variante que no pertenece al catálogo público devuelve 404.

Recomendaciones, chat y Maps comparten un límite de 30 consultas por IP cada 15 minutos. El tiempo conserva su límite independiente de 20. El JSON se limita a 64 KiB para admitir el historial y se valida antes de llamar a los servicios. Ningún asistente recibe el JWT administrativo.

La ejecución de herramientas de recomendaciones y chat se comparte en catalogAgent.js; cada asistente mantiene su propio prompt y service. Solo se permite una llamada de lectura sin argumentos y una segunda ronda para responder. El modelo no puede cambiar el slug, la moneda ni ejecutar herramientas distintas.

Las pruebas cubren aislamiento de datos, validación de historial, precio exacto, preferencias combinadas, IDs inventados, argumentos de herramientas, errores y límites. También se han comprobado una recomendación y una pregunta con Groq real.

## Mapa y asistente de acceso

`POST /api/maps/:slug` admite `{ "currency": "EUR", "variantId": "aaaaaaaaaaaaaaaaaaaaaaaa", "travelMode": "driving" }`. La variante es opcional; `travelMode` acepta `driving`, `walking`, `bicycling` o `transit`. No se admiten destinos, coordenadas ni orígenes proporcionados por el cliente: se recuperan del catálogo público de la ruta.

El agente reutiliza Groq y `catalogAgent`, con el prompt `mapsPrompt.js` y la herramienta de lectura `get_route_access`. El contexto contiene únicamente la ubicación publicada, el punto de encuentro, el modo elegido y el transporte de la variante seleccionada. No tiene acceso a tráfico, horarios, itinerarios ni a Google Routes/Places; no genera un trazado GPS.

La respuesta incluye `destination`, `mapsUrl` y `analysis`. El enlace de indicaciones se construye en el servidor con el punto de encuentro o, si no consta, las coordenadas del destino. Usa [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started), sin clave adicional y sin enviar la ubicación del usuario. Si Groq no está configurado o falla, se conserva el destino y el enlace, con `analysis.status=unavailable`. Una ruta no disponible devuelve 404; si no tiene ubicación publicada devuelve `status=unavailable`.

El frontend representa el destino con Leaflet 1.9.4 y teselas de OpenStreetMap con atribución visible. Las coordenadas de la ubicación son una referencia del destino, no necesariamente el punto de encuentro exacto. El mapa se carga solo al desplegar «Cómo llegar»; el resumen de IA requiere pulsar el botón de consulta.

El gateway sobrescribe las cabeceras de IP del cliente y este servicio confía solo en los proxies configurados en `TRUST_PROXY`. Así, los límites del tiempo y de los demás asistentes siguen aplicándose al cliente. La consulta del catálogo continúa siendo interna y directa mediante `CATALOG_API_URL`, sin pasar por el gateway.
