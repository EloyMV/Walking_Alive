import mongoose from 'mongoose';
import { routeRepository } from '../repositories/routeRepository.js';
import { generateSlug } from '../utils/slug.util.js';
import { AppError } from '../utils/app-error.js';
import { ROUTE_STATUSES } from '../utils/routeStatus.js';
import { relationsFor, ensureValidRelations, ensureValidUpdate, ensureNoDependents } from './referentialIntegrity.js';

class RouteService {
  async createRoute(payload) {
    const data = this.#toRoutePayload(payload);
    this.#validateTitle(data.title);
    if (data.minParticipants === undefined) data.minParticipants = 1;
    if (data.maxParticipants === undefined) data.maxParticipants = 20;
    this.#validateParticipants(data.minParticipants, data.maxParticipants);
    await ensureValidRelations('route', data);

    if (await routeRepository.isTitleUsed(data.title)) {
      throw new AppError('Ya existe una ruta con este título', 409);
    }
    const reservedSlugs = new Set();
    while (true) {
      const slug = await this.#buildUniqueSlug(data.title, undefined, reservedSlugs);
      try {
        const created = await routeRepository.create({ ...data, slug });
        return created;
      } catch (error) {
        if (!this.#isSlugDuplicate(error)) throw error;
        reservedSlugs.add(slug);
      }
    }
  }

  async getAllRoutes(filters = {}) {
    return routeRepository.findAll(filters);
  }

  async findById(id) {
    this.#validateObjectId(id);
    const route = await routeRepository.findById(id);
    if (!route) throw new AppError('Ruta no encontrada', 404);
    return route;
  }

  async getRouteById(id) {
    return this.findById(id);
  }

  async getRouteBySlug(slug) {
    if (typeof slug !== 'string' || !slug.trim()) {
      throw new AppError('El slug es obligatorio', 400);
    }
    const route = await routeRepository.findBySlug(slug.trim());
    if (!route) throw new AppError('Ruta no encontrada', 404);
    return route;
  }

  async updateRoute(id, payload) {
    const current = await this.#getCurrent(id);
    const data = this.#toRoutePayload(payload);
    if (Object.keys(data).length === 0) {
      throw new AppError('Debe proporcionar al menos un campo para actualizar', 400);
    }

    if (Object.hasOwn(data, 'title')) this.#validateTitle(data.title);
    const minParticipants = Object.hasOwn(data, 'minParticipants') ? data.minParticipants : (current.minParticipants ?? 1);
    const maxParticipants = Object.hasOwn(data, 'maxParticipants') ? data.maxParticipants : (current.maxParticipants ?? 20);
    this.#validateParticipants(minParticipants, maxParticipants);
    await ensureValidUpdate('route', id, current, data);

    if (Object.hasOwn(data, 'title') && await routeRepository.isTitleUsed(data.title, id)) {
      throw new AppError('Ya existe una ruta con este título', 409);
    }
    const reservedSlugs = new Set();
    while (true) {
      if (Object.hasOwn(data, 'title')) {
        data.slug = await this.#buildUniqueSlug(data.title, id, reservedSlugs);
      }
      try {
        const updated = await routeRepository.update(id, data);
        if (!updated) throw new AppError('Ruta no encontrada', 404);
        return updated;
      } catch (error) {
        if (!data.slug || !this.#isSlugDuplicate(error)) throw error;
        reservedSlugs.add(data.slug);
      }
    }
  }

  async updateAssociations(id, payload) {
    const data = this.#toRoutePayload(payload);
    const fields = relationsFor('route').map(({ field }) => field);
    const associations = Object.fromEntries(fields.filter((field) => Object.hasOwn(data, field)).map((field) => [field, data[field]]));
    return this.updateRoute(id, associations);
  }

  async setActivation(id, isActive) {
    return this.changeIsActive(id, isActive);
  }

  async deleteRoute(id) {
    this.#validateObjectId(id);
    const current = await routeRepository.findByIdIncludingDeleted(id);
    if (!current) throw new AppError('Ruta no encontrada', 404);
    if (current.deletedAt) return { alreadyDeleted: true };
    await ensureNoDependents('route', id, 'eliminar');
    if (!await routeRepository.softDelete(id)) throw new AppError('Ruta no encontrada', 404);
    return { alreadyDeleted: false };
  }

  async softDelete(id) {
    await this.#getCurrent(id);
    await ensureNoDependents('route', id, 'eliminar');
    const route = await routeRepository.softDelete(id);
    if (!route) throw new AppError('Ruta no encontrada', 404);
    return route;
  }

  async changeIsActive(id, isActive) {
    this.#validateObjectId(id);
    if (typeof isActive !== 'boolean') {
      throw new AppError('isActive debe ser un booleano', 400);
    }
    await ensureValidUpdate('route', id, await this.#getCurrent(id), { isActive });
    const route = await routeRepository.changeIsActive(id, isActive);
    if (!route) throw new AppError('Ruta no encontrada', 404);
    return route;
  }

  async changeStatus(id, status) {
    this.#validateObjectId(id);
    this.#validateStatus(status);
    await ensureValidRelations('route', await this.#getCurrent(id));
    const route = await routeRepository.changeStatus(id, status);
    if (!route) throw new AppError('Ruta no encontrada', 404);
    return route;
  }

  async restoreDelete(id) {
    const current = await this.#getCurrent(id, true);
    if (!current.deletedAt) throw new AppError('Ruta no encontrada', 404);
    await ensureValidRelations('route', current);
    const route = await routeRepository.restoreDelete(id);
    if (!route) throw new AppError('Ruta no encontrada', 404);
    return route;
  }

  async #getCurrent(id, includeDeleted = false) {
    this.#validateObjectId(id);
    const current = await routeRepository.findByIdIncludingDeleted(id);
    if (!current || (!includeDeleted && current.deletedAt)) {
      throw new AppError('Ruta no encontrada', 404);
    }
    return typeof current.toObject === 'function' ? current.toObject({ virtuals: true }) : { ...current };
  }

  #validateObjectId(id, message = 'Formato de ID inválido') {
    if (!mongoose.isObjectIdOrHexString(id)) {
      throw new AppError(message, 400);
    }
  }

  #validateTitle(title) {
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) {
      throw new AppError('El título debe tener entre 1 y 120 caracteres', 400);
    }
  }

  #validateStatus(status) {
    if (!ROUTE_STATUSES.includes(status)) {
      throw new AppError('El estado debe ser programado, en curso o finalizado', 400);
    }
  }

  #validateParticipants(minParticipants, maxParticipants) {
    if (!Number.isInteger(minParticipants) || minParticipants < 1 ||
        !Number.isInteger(maxParticipants) || maxParticipants < 1) {
      throw new AppError('minParticipants y maxParticipants deben ser enteros mayores que cero', 400);
    }
    if (minParticipants > maxParticipants) {
      throw new AppError('minParticipants no puede superar maxParticipants', 400);
    }
  }

  #toRoutePayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new AppError('El payload de la ruta debe ser un objeto', 400);
    }
    if (Object.hasOwn(payload, 'status') && payload.status !== undefined) this.#validateStatus(payload.status);
    // _id, slug, deletedAt y las fechas de auditoría no se reciben del cliente.
    const fields = [
      'title', 'description', 'location', 'distanceKm', 'difficulty',
      'categoryId', 'locationId', 'guideId', 'createdByUserId',
      'durationMinutes', 'startAt', 'recommendedEquipment',
      'minParticipants', 'maxParticipants', 'url_image', 'status', 'isActive'
    ];
    return Object.fromEntries(fields
      .filter((field) => Object.hasOwn(payload, field) && payload[field] !== undefined)
      .map((field) => [field, typeof payload[field] === 'string' ? payload[field].trim() : payload[field]]));
  }

  async #buildUniqueSlug(title, excludeId, reservedSlugs) {
    const baseSlug = generateSlug(title);
    for (let suffix = 0; ; suffix += 1) {
      const candidate = suffix === 0 ? baseSlug : `${baseSlug}-${suffix}`;
      if (!reservedSlugs.has(candidate) && !(await routeRepository.slugExists(candidate, excludeId))) {
        return candidate;
      }
    }
  }

  #isSlugDuplicate(error) {
    return error.code === 11000 && (error.keyPattern?.slug || error.keyValue?.slug);
  }
}

export const routeService = new RouteService();
