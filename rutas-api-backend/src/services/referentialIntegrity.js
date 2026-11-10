import mongoose from 'mongoose';
import { AppError } from '../utils/app-error.js';
import { roleRepository } from '../repositories/roleRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { categoryRepository } from '../repositories/categoryRepository.js';
import { locationRepository } from '../repositories/locationRepository.js';
import { guideRepository } from '../repositories/guideRepository.js';
import { routeRepository } from '../repositories/routeRepository.js';
import { variantRepository } from '../repositories/variantRepository.js';

const entities = {
  role: { repository: roleRepository, label: 'Rol' },
  user: { repository: userRepository, label: 'Usuario' },
  category: { repository: categoryRepository, label: 'Categoría' },
  location: { repository: locationRepository, label: 'Ubicación' },
  guide: { repository: guideRepository, label: 'Guía' },
  route: { repository: routeRepository, label: 'Ruta' },
  variant: { repository: variantRepository, label: 'Variante' }
};

// Única declaración de relaciones: también permite obtener sus dependencias inversas.
const relations = [
  { entity: 'user', field: 'roleId', target: 'role', required: true },
  { entity: 'guide', field: 'userId', target: 'user', required: true },
  { entity: 'variant', field: 'routeId', target: 'route', required: true },
  { entity: 'route', field: 'categoryId', target: 'category' },
  { entity: 'route', field: 'locationId', target: 'location' },
  { entity: 'route', field: 'guideId', target: 'guide' },
  { entity: 'route', field: 'createdByUserId', target: 'user' }
];

export const relationsFor = (entity) => {
  if (!Object.hasOwn(entities, entity)) throw new TypeError(`Entidad desconocida: ${entity}`);
  return relations.filter((relation) => relation.entity === entity);
};

export async function ensureValidUpdate(entity, id, current, changes) {
  // No permitir que el casting de Mongoose eluda la comprobación de desactivación.
  if (Object.hasOwn(changes, 'isActive') && typeof changes.isActive !== 'boolean') {
    throw new AppError('isActive debe ser un booleano', 400);
  }
  await ensureValidRelations(entity, { ...current, ...changes });
  if (changes.isActive === false) await ensureNoDependents(entity, id, 'deshabilitar');
}

export async function ensureValidRelations(entity, data) {
  for (const { field, target, required = false } of relationsFor(entity)) {
    const id = data[field];
    if (id === null || id === undefined) {
      if (required) throw new AppError(`${field} es obligatorio`, 400);
      continue;
    }
    if (!mongoose.isObjectIdOrHexString(id)) {
      throw new AppError(`${field} debe ser un ID válido de MongoDB`, 400);
    }
    const { repository, label } = entities[target];
    // Sin populate: una referencia borrada debe conservar su ID para poder validarla.
    const related = await repository.findByIdIncludingDeleted(id);
    if (!related || related.deletedAt) {
      throw new AppError(`La relación ${field} (${label}) no está disponible: el registro no existe o está eliminado`, 404);
    }
    if (related.isActive !== true) {
      throw new AppError(`La relación ${field} (${label}) no está disponible: el registro está inactivo`, 409);
    }
  }
}

export async function ensureNoDependents(entity, id, operation) {
  for (const { entity: dependent, field } of relations.filter((relation) => relation.target === entity)) {
    const { repository, label } = entities[dependent];
    // Inactivo no equivale a eliminado. También se cubren datos antiguos borrados aún activos.
    const exists = await repository.exists({
      [field]: id,
      $or: [{ deletedAt: null }, { isActive: true }]
    });
    if (exists) {
      throw new AppError(
        `No se puede ${operation} ${entities[entity].label.toLowerCase()}: hay registros dependientes activos o no eliminados en ${label}.${field}. Elimina o desvincula esos registros primero`,
        409
      );
    }
  }
}
