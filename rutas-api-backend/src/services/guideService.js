import { EntityService } from './entityService.js';
import { guideRepository } from '../repositories/guideRepository.js';

class GuideService extends EntityService {
  constructor() {
    super({
      repository: guideRepository,
      entity: 'guide',
      label: 'Guía',
      fields: [
        'userId', 'name', 'description', 'email', 'phone', 'licenseNumber',
        'specialty', 'url_image', 'status', 'isActive'
      ],
    });
  }

  async createGuide(payload) { return this.create(payload); }
  async getAllGuides(filters) { return this.getAll(filters); }
  async getGuideById(id) { return this.getById(id); }
  async getGuideBySlug(slug) { return this.getBySlug(slug); }
  async updateGuide(id, payload) { return this.update(id, payload); }
  async deleteGuide(id) { return this.deleteEntity(id); }
}

export const guideService = new GuideService();
