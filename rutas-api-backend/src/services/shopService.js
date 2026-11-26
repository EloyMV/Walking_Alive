import { shopRepository } from '../repositories/shopRepository.js';
import { shopCategoriesQuery, shopCurrencyQuery, shopId, shopLocationsQuery, shopProductsQuery, shopSlug } from '../validators/shopSchemas.js';
import { AppError } from '../utils/app-error.js';

class ShopService {
  getHome(queryParams = {}) {
    shopCategoriesQuery.parse(queryParams);
    return shopRepository.findHome();
  }

  getCategories(queryParams = {}) {
    shopCategoriesQuery.parse(queryParams);
    return shopRepository.findCategories();
  }

  getLocations(queryParams = {}) {
    const filters = shopLocationsQuery.parse(queryParams);
    return shopRepository.findLocations(filters);
  }

  async getProducts(queryParams = {}) {
    const { page, limit, sort, ...filters } = shopProductsQuery.parse(queryParams);
    const { items, total, priceRange } = await shopRepository.findProducts({
      filters, sort, skip: (page - 1) * limit, limit
    });
    const totalPages = Math.ceil(total / limit);
    return {
      items, priceRange,
      pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 && total > 0 }
    };
  }

  async getProductById(id, queryParams = {}) {
    const productId = shopId.parse(id);
    const filters = shopCurrencyQuery.parse(queryParams);
    return this.#requireProduct(await shopRepository.findProductById(productId, filters));
  }

  async getProductBySlug(slug, queryParams = {}) {
    const productSlug = shopSlug.parse(slug);
    const filters = shopCurrencyQuery.parse(queryParams);
    return this.#requireProduct(await shopRepository.findProductBySlug(productSlug, filters));
  }

  #requireProduct(product) {
    if (!product) throw new AppError('Producto no encontrado', 404);
    return product;
  }
}

export const shopService = new ShopService();
