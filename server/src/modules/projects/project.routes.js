import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import {
  addProjectMemberController,
  createProjectController,
  deleteProjectController,
  getProjectController,
  listProjectsController,
  removeProjectMemberController,
  updateProjectController
} from './project.controller.js';
import {
  createProjectSchema,
  listProjectsSchema,
  projectMemberParamsSchema,
  projectMemberSchema,
  projectParamsSchema,
  updateProjectSchema
} from './project.validation.js';

export const projectRouter = Router();
projectRouter.use(authenticate);
projectRouter.get('/:workspaceId/projects', validate(listProjectsSchema), listProjectsController);
projectRouter.post('/:workspaceId/projects', validate(createProjectSchema), createProjectController);
projectRouter.get('/:workspaceId/projects/:projectId', validate(projectParamsSchema), getProjectController);
projectRouter.patch('/:workspaceId/projects/:projectId', validate(updateProjectSchema), updateProjectController);
projectRouter.delete('/:workspaceId/projects/:projectId', validate(projectParamsSchema), deleteProjectController);
projectRouter.post('/:workspaceId/projects/:projectId/members', validate(projectMemberSchema), addProjectMemberController);
projectRouter.delete('/:workspaceId/projects/:projectId/members/:memberId', validate(projectMemberParamsSchema), removeProjectMemberController);
