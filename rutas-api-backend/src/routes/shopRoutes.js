import { Router } from 'express';
import { shopController } from '../controllers/shopController.js';

const router = Router();
// Catálogo público de solo lectura. Los CRUD administrativos conservan sus guards.
router.get('/home', shopController.getHome);
router.get('/categories', shopController.getCategories);
router.get('/locations', shopController.getLocations);
router.get('/products', shopController.getProducts);
router.get('/products/slug/:slug', shopController.getProductBySlug);
router.get('/products/:id', shopController.getProductById);

export default router;
