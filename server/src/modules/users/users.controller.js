import bcrypt from 'bcryptjs';
import { AppError } from '../../errors/AppError.js';
import { RefreshToken } from '../auth/refreshToken.model.js';

export const getProfile = (req, res) => {
  res.json({ success: true, message: 'Profile retrieved', data: { user: req.user } });
};

export const updateProfile = async (req, res, next) => {
  try {
    Object.assign(req.user, req.body);
    await req.user.save();
    res.json({ success: true, message: 'Profile updated', data: { user: req.user } });
  } catch (error) { next(error); }
};

export const changePassword = async (req, res, next) => {
  try {
    const user = await req.user.constructor.findById(req.user.id).select('+passwordHash');
    const valid = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!valid) throw new AppError('Current password is incorrect', 400);
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    await RefreshToken.updateMany({ userId: user._id }, { revokedAt: new Date() });
    res.json({ success: true, message: 'Password changed successfully', data: null });
  } catch (error) { next(error); }
};
