import { env } from '../../config/env.js';
import { login, logout, refreshSession, register } from './auth.service.js';

const cookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000
};

export const setSessionCookie = (res, refreshToken) => res.cookie('refreshToken', refreshToken, cookieOptions);
export const clearSessionCookie = (res) => res.clearCookie('refreshToken', { ...cookieOptions, maxAge: undefined });

export const registerUser = async (req, res, next) => {
  try {
    const { user, accessToken, refreshToken } = await register(req.body);
    setSessionCookie(res, refreshToken);
    res.status(201).json({ success: true, message: 'Registration successful', data: { user, accessToken } });
  } catch (error) { next(error); }
};

export const loginUser = async (req, res, next) => {
  try {
    const { user, accessToken, refreshToken } = await login(req.body);
    setSessionCookie(res, refreshToken);
    res.status(200).json({ success: true, message: 'Login successful', data: { user, accessToken } });
  } catch (error) { next(error); }
};

export const refresh = async (req, res, next) => {
  try {
    const session = await refreshSession(req.cookies?.refreshToken);
    setSessionCookie(res, session.refreshToken);
    res.json({ success: true, message: 'Session refreshed', data: { user: session.user, accessToken: session.accessToken } });
  } catch (error) { next(error); }
};

export const logoutUser = async (req, res, next) => {
  try {
    await logout(req.user.id, req.cookies?.refreshToken);
    clearSessionCookie(res);
    res.json({ success: true, message: 'Logout successful', data: null });
  } catch (error) { next(error); }
};
