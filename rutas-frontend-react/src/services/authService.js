import { request } from './api.js';

export const authService = {
  login(identifier, password) {
    const value = identifier.trim().toLowerCase();
    const credentials = value.includes('@') ? { email: value, password } : { username: value, password };
    return request('/auth/login', { method: 'POST', authenticated: false, body: JSON.stringify(credentials) });
  },
  logout() {
    return request('/auth/logout', { method: 'POST' });
  }
};
