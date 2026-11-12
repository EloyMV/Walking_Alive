import { profileService } from '../services/profileService.js';

export const profileController = {
  async getMe(req, res, next) {
    try {
      return res.json(req.profile);
    } catch (error) {
      return next(error);
    }
  },
  async updateMe(req, res, next) {
    try {
      req.profile = await profileService.updateOwnProfile(req.user.userId, req.body);
      return res.json(req.profile);
    } catch (error) {
      return next(error);
    }
  }
};
