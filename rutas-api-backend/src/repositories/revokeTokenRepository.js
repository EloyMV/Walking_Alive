import { RevokeToken } from '../models/RevokeToken.js';

export const revokeTokenRepository = {
  isRevoked: async (tokenHash) => Boolean(await RevokeToken.exists({ tokenHash })),
  async revoke({ tokenHash, userId, expiresAt }) {
    try {
      await RevokeToken.updateOne({ tokenHash }, {
        $setOnInsert: { tokenHash, userId, expiresAt, revokedAt: new Date() }
      }, { upsert: true, runValidators: true });
    } catch (error) {
      // Dos solicitudes simultáneas pueden intentar revocar el mismo JWT.
      if (error.code !== 11000 || !error.keyPattern?.tokenHash) throw error;
    }
  }
};
