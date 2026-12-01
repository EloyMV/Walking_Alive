import 'dotenv/config';
import { createApp } from './app.js';
import { readConfig } from './config/env.js';

const config = readConfig();
const server = createApp({ config }).listen(config.port, config.host, () => {
  console.log('Backend IA disponible en http://' + config.host + ':' + config.port);
  if (!config.groqApiKey) console.log('GROQ_API_KEY no configurada: el tiempo funciona sin resumen; recomendaciones y chat necesitan la clave.');
});
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? 'El puerto del backend IA ya está ocupado.' : 'No se pudo iniciar el backend IA.');
  process.exitCode = 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
