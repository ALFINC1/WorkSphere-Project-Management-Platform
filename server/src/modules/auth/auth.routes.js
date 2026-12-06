import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import { loginSchema, registerSchema } from './auth.validation.js';
import { loginUser, logoutUser, refresh, registerUser } from './auth.controller.js';

export const authRouter = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });

authRouter.post('/register', authLimiter, validate(registerSchema), registerUser);
authRouter.post('/login', authLimiter, validate(loginSchema), loginUser);
authRouter.post('/refresh', refresh);
authRouter.post('/logout', authenticate, logoutUser);
authRouter.get('/me', authenticate, (req, res) => {
  res.json({ success: true, message: 'Authenticated user', data: { user: req.user } });
});
