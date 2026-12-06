import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { profileSchema, passwordSchemaValidation } from '../auth/auth.validation.js';
import { changePassword, getProfile, updateProfile } from './users.controller.js';

export const usersRouter = Router();
usersRouter.use(authenticate);
usersRouter.get('/me', getProfile);
usersRouter.patch('/me', validate(profileSchema), updateProfile);
usersRouter.patch('/me/password', validate(passwordSchemaValidation), changePassword);
