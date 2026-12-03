import 'dotenv/config';
import { createApp } from './app.js';
import { readConfig } from './config/env.js';

const config = readConfig();
const server = createApp({ config }).listen(config.port, config.host, () => {
  console.log('API Gateway disponible en http://' + config.host + ':' + config.port);
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'El puerto del API Gateway ya está ocupado.' : 'No se pudo iniciar el API Gateway.');
  process.exitCode = 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  server.close(() => process.exit(0));
  setTimeout(() => { server.closeAllConnections(); process.exit(0); }, 10000).unref();
});
