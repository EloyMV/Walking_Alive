import { userRepository } from '../repositories/userRepository.js';
import { EntityService } from './entityService.js';
import { hashPassword } from '../utils/password.js';
import { stripUserSecrets } from '../utils/user.js';
import { AppError } from '../utils/app-error.js';

export class UserService extends EntityService {
  constructor({ repository = userRepository, fields = [
    'roleId', 'name', 'lastName', 'username', 'email', 'passwordHash', 'phone', 'url_image', 'status', 'isActive'
  ] } = {}) {
    super({
      repository,
      entity: 'user',
      label: 'Usuario',
      fields,
      slugSource: (data) => `${data.name || ''} ${data.lastName || ''}`,
      slugFields: ['name', 'lastName'],
      sanitize: (plain) => stripUserSecrets(null, plain)
    });
  }

  async create(payload) { return super.create(await this.#withPasswordHash(payload)); }
  async update(id, payload) { return super.update(id, await this.#withPasswordHash(payload)); }

  async #withPasswordHash(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Object.hasOwn(payload, 'password')) return payload;
    if (Object.hasOwn(payload, 'passwordHash')) throw new AppError('Usa password o passwordHash, no ambos', 400);
    const { password, ...data } = payload;
    return { ...data, passwordHash: await hashPassword(password) };
  }

  createUser(payload) { return this.create(payload); }
  getAllUsers(filters) { return this.getAll(filters); }
  getUserById(id) { return this.getById(id); }
  getUserBySlug(slug) { return this.getBySlug(slug); }
  updateUser(id, payload) { return this.update(id, payload); }
  deleteUser(id) { return this.deleteEntity(id); }
}

export const userService = new UserService();
