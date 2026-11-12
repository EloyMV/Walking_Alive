import argon2 from 'argon2';
import { z } from 'zod';

export const passwordSchema = z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128);

export const hashPassword = async (password) => argon2.hash(passwordSchema.parse(password), {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1
});

export const isArgon2Hash = (value) => typeof value === 'string' && /^\$argon2(id|i|d)\$/.test(value);

export const verifyPassword = async (password, hash) => {
  if (typeof password !== 'string' || !isArgon2Hash(hash)) return false;
  try {
    return await argon2.verify(hash, password);
  } catch {
    // Los hashes heredados o dañados nunca se comparan como texto plano.
    return false;
  }
};
