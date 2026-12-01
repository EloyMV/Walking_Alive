import { userRepository } from './userRepository.js';

export const profileFields = ['name', 'lastName', 'username', 'email', 'phone', 'url_image', 'accessibility'];

// El perfil vive en User. Se comparte la persistencia y se limita lo que puede editar.
export const profileRepository = {
  findById: (userId) => userRepository.findById(userId),
  findByIdIncludingDeleted: (userId) => userRepository.findByIdIncludingDeleted(userId),
  slugExists: (slug, excludeId) => userRepository.slugExists(slug, excludeId),
  update: (userId, data) => userRepository.update(userId, Object.fromEntries(
    [...profileFields, 'slug']
      .filter((field) => Object.hasOwn(data, field))
      .map((field) => [field, data[field]])
  ))
};
