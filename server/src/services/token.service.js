import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const signAccessToken = (user) => jwt.sign(
  { sub: user.id, role: user.role, status: user.status },
  env.accessSecret,
  { expiresIn: env.accessExpiresIn }
);

export const signRefreshToken = ({ userId, familyId, tokenId }) => jwt.sign(
  { sub: userId, familyId, tokenId, type: 'refresh' },
  env.refreshSecret,
  { expiresIn: env.refreshExpiresIn }
);

export const verifyRefreshToken = (token) => jwt.verify(token, env.refreshSecret);
export const verifyAccessToken = (token) => jwt.verify(token, env.accessSecret);
