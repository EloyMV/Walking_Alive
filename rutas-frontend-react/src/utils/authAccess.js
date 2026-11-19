import { ROUTES } from '../routes/paths.js';

export const isAdminProfile = (profile) => Boolean(
  profile && !profile.deletedAt && profile.isActive !== false && profile.status === 'enabled' &&
  profile.roleId && !profile.roleId.deletedAt && profile.roleId.isActive !== false &&
  profile.roleId.status === 'enabled' && profile.roleId.name?.trim().toLowerCase() === 'administrador'
);

export const loginDestination = (from, fallback = ROUTES.routes) => {
  if (typeof from !== 'string' || !/^\/(?![\/\\])/.test(from) || from.includes('\\')) return fallback;
  if (from.split(/[?#]/)[0].replace(/\/+$/, '') === ROUTES.login) return fallback;
  return from;
};
