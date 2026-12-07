import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';
import { workspaceRouter } from '../modules/workspaces/workspace.routes.js';
import { projectRouter } from '../modules/projects/project.routes.js';

export const apiRouter = Router();
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/workspaces', workspaceRouter);
apiRouter.use('/workspaces', projectRouter);
