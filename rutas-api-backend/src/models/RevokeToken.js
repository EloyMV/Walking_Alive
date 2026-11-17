import mongoose from 'mongoose';

const revokeTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, match: /^[a-f0-9]{64}$/ },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  revokedAt: { type: Date, default: Date.now, required: true },
  expiresAt: { type: Date, required: true }
}, { collection: 'revoke_token' });

// La revocación solo necesita conservarse mientras el JWT pueda utilizarse.
revokeTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RevokeToken = mongoose.model('RevokeToken', revokeTokenSchema);
