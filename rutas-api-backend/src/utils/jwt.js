import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'node:crypto';
import { AppError } from './app-error.js';

const issuer = 'walkingalive-api';
const audience = 'walkingalive';

export const hashAccessToken = (token) => createHash('sha256').update(token).digest('hex');

export const getJwtConfig = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new AppError('Configura JWT_SECRET con al menos 32 bytes aleatorios', 500);
  }
  const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
  if (!/^[1-9]\d*(s|m|h|d)$/.test(expiresIn)) {
    throw new AppError('JWT_EXPIRES_IN debe ser una duración positiva, por ejemplo 1h', 500);
  }
  return { secret, expiresIn };
};

export const signAccessToken = ({ userId, role }) => {
  const { secret, expiresIn } = getJwtConfig();
  return jwt.sign({ userId: String(userId), role }, secret, {
    algorithm: 'HS256', expiresIn, issuer, audience, subject: String(userId), jwtid: randomUUID()
  });
};

export const verifyAccessToken = (token) => {
  const { secret } = getJwtConfig();
  let payload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience });
  } catch {
    throw new AppError('Token inválido o caducado', 401);
  }
  if (!payload || typeof payload !== 'object' ||
      !/^[a-fA-F0-9]{24}$/.test(payload.userId) || payload.sub !== payload.userId ||
      typeof payload.role !== 'string' || !payload.role.trim() ||
      !Number.isFinite(payload.exp)) {
    throw new AppError('Token inválido o caducado', 401);
  }
  return payload;
};
