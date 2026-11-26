import { shopService } from '../services/shopService.js';

export const shopController = {
  async getHome(req, res, next) {
    try { res.set('Cache-Control', 'no-store').json(await shopService.getHome(req.query)); }
    catch (error) { next(error); }
  },
  async getCategories(req, res, next) {
    try { res.json(await shopService.getCategories(req.query)); }
    catch (error) { next(error); }
  },
  async getLocations(req, res, next) {
    try { res.json(await shopService.getLocations(req.query)); }
    catch (error) { next(error); }
  },
  async getProducts(req, res, next) {
    try { res.json(await shopService.getProducts(req.query)); }
    catch (error) { next(error); }
  },
  async getProductById(req, res, next) {
    try { res.json(await shopService.getProductById(req.params.id, req.query)); }
    catch (error) { next(error); }
  },
  async getProductBySlug(req, res, next) {
    try { res.json(await shopService.getProductBySlug(req.params.slug, req.query)); }
    catch (error) { next(error); }
  }
};
