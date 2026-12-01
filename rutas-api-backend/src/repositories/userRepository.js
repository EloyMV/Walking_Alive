import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { createRepository } from './createRepository.js';

const populate = [
  { path: 'roleId', model: Role, match: { deletedAt: null } }
];

export const userRepository = {
  ...createRepository(User, ["roleId","name","lastName","username","email","passwordHash","phone","url_image","accessibility","slug","status","isActive"], populate),
  // El hash solo se selecciona explícitamente para comprobar credenciales.
  findByEmailWithPassword: (email) => User.findOne({ email, deletedAt: null })
    .select('+passwordHash').populate(populate),
  findByUsernameWithPassword: (username) => User.findOne({ username, deletedAt: null })
    .select('+passwordHash').populate(populate)
};
