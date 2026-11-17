import { request } from './api.js';

export const profileService = {
  get: (options = {}) => request('/profile/me', options),
  update: (data) => request('/profile/me', { method: 'PATCH', body: JSON.stringify(data) })
};
