import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { User } from '../users/user.model.js';
import { RefreshToken } from './refreshToken.model.js';
import { AppError } from '../../errors/AppError.js';
import { env } from '../../config/env.js';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../../services/token.service.js';

const refreshLifetimeMs = 7 * 24 * 60 * 60 * 1000;

export const createSession = async (user) => {
  const familyId = crypto.randomUUID();
  const record = await RefreshToken.create({
    userId: user._id,
    tokenHash: 'pending',
    familyId,
    expiresAt: new Date(Date.now() + refreshLifetimeMs)
  });
  const refreshToken = signRefreshToken({ userId: user.id, familyId, tokenId: record.id });
  record.tokenHash = hashToken(refreshToken);
  await record.save();
  return { accessToken: signAccessToken(user), refreshToken };
};

export const register = async ({ fullName, email, password }) => {
  const existing = await User.findOne({ email });
  if (existing) throw new AppError('An account with this email already exists', 409);
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ fullName, email, passwordHash, status: 'active' });
  const session = await createSession(user);
  return { user, ...session };
};

export const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || user.status !== 'active') throw new AppError('Invalid email or password', 401);
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new AppError('Invalid email or password', 401);
  const session = await createSession(user);
  return { user, ...session };
};

export const refreshSession = async (rawToken) => {
  if (!rawToken) throw new AppError('Refresh token required', 401);
  let payload;
  try {
    payload = verifyRefreshToken(rawToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }
  const record = await RefreshToken.findById(payload.tokenId);
  if (!record || record.revokedAt || record.expiresAt <= new Date() ||
      record.tokenHash !== hashToken(rawToken) || record.familyId !== payload.familyId) {
    const familyId = record?.familyId || payload.familyId;
    if (familyId) await RefreshToken.updateMany({ familyId }, { revokedAt: new Date() });
    throw new AppError('Refresh token revoked', 401);
  }
  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'active') throw new AppError('Authentication required', 401);

  record.revokedAt = new Date();
  const replacement = await RefreshToken.create({
    userId: user._id,
    tokenHash: 'pending',
    familyId: record.familyId,
    expiresAt: record.expiresAt
  });
  const refreshToken = signRefreshToken({ userId: user.id, familyId: record.familyId, tokenId: replacement.id });
  replacement.tokenHash = hashToken(refreshToken);
  await replacement.save();
  record.replacedByTokenId = replacement._id;
  await record.save();
  return { accessToken: signAccessToken(user), refreshToken, user };
};

export const logout = async (userId, rawToken) => {
  if (rawToken) {
    try {
      const payload = verifyRefreshToken(rawToken);
      await RefreshToken.updateMany({ familyId: payload.familyId, userId }, { revokedAt: new Date() });
    } catch {
      await RefreshToken.updateMany({ userId }, { revokedAt: new Date() });
    }
  } else {
    await RefreshToken.updateMany({ userId }, { revokedAt: new Date() });
  }
};
