import { Variant } from '../models/Variant.js';
import { Route } from '../models/Route.js';
import { createRepository } from './createRepository.js';

export const variantRepository = createRepository(Variant, ["routeId","name","description","sku","price","currency","capacity","distanceKm","difficulty","durationMinutes","minimumAge","includesTransport","url_image","slug","status","isActive"], [
  { path: 'routeId', model: Route, match: { deletedAt: null } }
]);
