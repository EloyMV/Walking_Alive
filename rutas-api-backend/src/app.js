import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routeRoutes from './routes/routeRoutes.js';
import roleRoutes from './routes/roleRoutes.js';
import userRoutes from './routes/userRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import guideRoutes from './routes/guideRoutes.js';
import variantRoutes from './routes/variantRoutes.js';
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import { authenticate } from './middlewares/authenticate.js';
import { authorize } from './middlewares/authorize.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { setupSwagger } from './config/swagger.js';
import { AppError } from './utils/app-error.js';

const app = express();

// Middlewares
app.use(helmet());
app.use(morgan('dev'));
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

// Documentación Swagger
setupSwagger(app);

// Rutas API
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', authenticate, authorize('administrador'), roleRoutes);
// Lectura con sesión; la administración del catálogo queda reservada al administrador.
const catalogAccess = (req, res, next) => ['GET', 'HEAD'].includes(req.method)
  ? next() : authorize('administrador')(req, res, next);
for (const [path, router] of [
  ['routes', routeRoutes], ['categories', categoryRoutes], ['locations', locationRoutes],
  ['guides', guideRoutes], ['variants', variantRoutes]
]) app.use(`/api/${path}`, authenticate, catalogAccess, router);

// Middleware centralizado de errores
app.use((req, res, next) => next(new AppError('Recurso no encontrado', 404)));
app.use(errorHandler);

export default app;
