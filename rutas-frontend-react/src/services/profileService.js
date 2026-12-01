import { request } from './api.js';

export const profileService = {
  get: (options = {}) => request('/profile/me', options),
  update: (data, options = {}) => request('/profile/me', { ...options, method: 'PATCH', body: JSON.stringify(data) })
};
