import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import {
  acceptInvitationController,
  createInvitationController,
  createWorkspaceController,
  deleteWorkspaceController,
  getWorkspaceController,
  listMembersController,
  listMyInvitationsController,
  listWorkspaceInvitationsController,
  listWorkspacesController,
  rejectInvitationController,
  removeMemberController,
  revokeInvitationController,
  updateMemberRoleController,
  updateWorkspaceController
} from './workspace.controller.js';
import {
  createWorkspaceSchema,
  invitationActionSchema,
  invitationParamsSchema,
  inviteMemberSchema,
  memberParamsSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
  workspaceParamsSchema
} from './workspace.validation.js';

export const workspaceRouter = Router();
workspaceRouter.use(authenticate);

workspaceRouter.get('/invitations/me', listMyInvitationsController);
workspaceRouter.post('/invitations/accept', validate(invitationActionSchema), acceptInvitationController);
workspaceRouter.post('/invitations/reject', validate(invitationActionSchema), rejectInvitationController);

workspaceRouter.get('/', listWorkspacesController);
workspaceRouter.post('/', validate(createWorkspaceSchema), createWorkspaceController);
workspaceRouter.get('/:workspaceId', validate(workspaceParamsSchema), getWorkspaceController);
workspaceRouter.patch('/:workspaceId', validate(updateWorkspaceSchema), updateWorkspaceController);
workspaceRouter.delete('/:workspaceId', validate(workspaceParamsSchema), deleteWorkspaceController);
workspaceRouter.get('/:workspaceId/members', validate(workspaceParamsSchema), listMembersController);
workspaceRouter.delete('/:workspaceId/members/:memberId', validate(memberParamsSchema), removeMemberController);
workspaceRouter.patch('/:workspaceId/members/:memberId', validate(updateMemberRoleSchema), updateMemberRoleController);
workspaceRouter.get('/:workspaceId/invitations', validate(workspaceParamsSchema), listWorkspaceInvitationsController);
workspaceRouter.post('/:workspaceId/invitations', validate(inviteMemberSchema), createInvitationController);
workspaceRouter.delete('/:workspaceId/invitations/:invitationId', validate(invitationParamsSchema), revokeInvitationController);
