import { UserService } from './userService.js';
import { profileRepository, profileFields } from '../repositories/profileRepository.js';
import { profileBody } from '../validators/userSchemas.js';

// Reutiliza las reglas de usuario: slug, relaciones, conflictos y campos privados.
const profiles = new UserService({ repository: profileRepository, fields: profileFields });

class ProfileService {
  getOwnProfile(userId) {
    return profiles.getUserById(userId);
  }

  async updateOwnProfile(userId, payload) {
    // Segunda validación para impedir cambios de permisos desde otros consumidores.
    return profiles.updateUser(userId, profileBody.parse(payload));
  }
}

export const profileService = new ProfileService();
