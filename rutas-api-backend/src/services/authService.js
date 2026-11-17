import { randomBytes } from 'node:crypto';
import { userRepository } from '../repositories/userRepository.js';
import { revokeTokenRepository } from '../repositories/revokeTokenRepository.js';
import { AppError } from '../utils/app-error.js';
import { hashPassword, isArgon2Hash, verifyPassword } from '../utils/password.js';
import { signAccessToken, getJwtConfig } from '../utils/jwt.js';
import { canAuthenticate, presentUser, resolveUserRole } from '../utils/user.js';
import { loginBody } from '../validators/userSchemas.js';

let dummyHash;

class AuthService {
  logout(authenticatedToken) {
    // Este contexto procede exclusivamente de authenticate, nunca del cuerpo HTTP.
    return revokeTokenRepository.revoke(authenticatedToken);
  }

  async login(credentials) {
    const { email, username, password } = loginBody.parse(credentials);
    const user = email
      ? await userRepository.findByEmailWithPassword(email)
      : await userRepository.findByUsernameWithPassword(username);
    // También se verifica un hash cuando la cuenta no existe.
    dummyHash ??= hashPassword(randomBytes(32).toString('hex'));
    const valid = await verifyPassword(password,
      isArgon2Hash(user?.passwordHash) ? user.passwordHash : await dummyHash);
    if (!user || !valid || !canAuthenticate(user) || !isArgon2Hash(user.passwordHash)) {
      throw new AppError('Credenciales inválidas', 401);
    }
    const role = resolveUserRole(user);
    return {
      token: signAccessToken({ userId: user._id, role }),
      tokenType: 'Bearer',
      expiresIn: getJwtConfig().expiresIn,
      user: presentUser(user)
    };
  }
}

export const authService = new AuthService();
