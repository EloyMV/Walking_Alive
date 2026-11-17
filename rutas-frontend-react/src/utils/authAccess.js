import { ROUTES } from '../routes/paths.js';

export const isAdminProfile = (profile) => Boolean(
  profile && !profile.deletedAt && profile.isActive !== false && profile.status === 'enabled' &&
  profile.roleId && !profile.roleId.deletedAt && profile.roleId.isActive !== false &&
  profile.roleId.status === 'enabled' && profile.roleId.name?.trim().toLowerCase() === 'administrador'
);

export const loginDestination = (from) => {
  if (typeof from !== 'string' || !/^\/(?![\/\\])/.test(from) || from.includes('\\')) return ROUTES.routes;
  if (from.split(/[?#]/)[0].replace(/\/+$/, '') === ROUTES.login) return ROUTES.routes;
  return from;
};
