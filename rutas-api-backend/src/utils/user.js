import { generateSlug } from './slug.util.js';

export const stripUserSecrets = (_document, plain) => {
  delete plain.passwordHash;
  delete plain.password;
  return plain;
};

export const presentUser = (user) => stripUserSecrets(null,
  typeof user.toObject === 'function' ? user.toObject() : { ...user });

export const resolveUserRole = (user) => {
  const role = user?.roleId;
  if (!role || typeof role !== 'object' || !role.name || role.deletedAt ||
      role.isActive === false || role.status !== 'enabled') return null;
  return generateSlug(role.name);
};

export const canAuthenticate = (user) => Boolean(user && !user.deletedAt &&
  user.isActive !== false && user.status === 'enabled' && resolveUserRole(user));
