import {
  acceptInvitation,
  createInvitation,
  createWorkspace,
  deleteWorkspace,
  getWorkspaceDetails,
  listMembers,
  listMyInvitations,
  listWorkspaceInvitations,
  listWorkspaces,
  rejectInvitation,
  removeMember,
  revokeInvitation,
  updateMemberRole,
  updateWorkspace
} from './workspace.service.js';

const respond = (message, action, status = 200) => async (req, res, next) => {
  try {
    const result = await action(req);
    res.status(status).json({ success: true, message, data: result ?? null });
  } catch (error) {
    next(error);
  }
};

export const listWorkspacesController = respond('Workspaces retrieved', (req) => listWorkspaces(req.user._id).then((workspaces) => ({ workspaces })));
export const createWorkspaceController = respond('Workspace created', (req) => createWorkspace(req.user, req.body).then((workspace) => ({ workspace })), 201);
export const getWorkspaceController = respond('Workspace retrieved', (req) => getWorkspaceDetails(req.params.workspaceId, req.user._id).then((workspace) => ({ workspace })));
export const updateWorkspaceController = respond('Workspace updated', (req) => updateWorkspace(req.params.workspaceId, req.user._id, req.body).then((workspace) => ({ workspace })));
export const deleteWorkspaceController = respond('Workspace deleted', (req) => deleteWorkspace(req.params.workspaceId, req.user._id));
export const listMembersController = respond('Members retrieved', (req) => listMembers(req.params.workspaceId, req.user._id).then((members) => ({ members })));
export const removeMemberController = respond('Member removed', (req) => removeMember(req.params.workspaceId, req.user._id, req.params.memberId));
export const updateMemberRoleController = respond('Member role updated', (req) => updateMemberRole(req.params.workspaceId, req.user._id, req.params.memberId, req.body.role).then((member) => ({ member })));
export const listWorkspaceInvitationsController = respond('Invitations retrieved', (req) => listWorkspaceInvitations(req.params.workspaceId, req.user._id).then((invitations) => ({ invitations })));
export const createInvitationController = respond('Invitation created', (req) => createInvitation(req.params.workspaceId, req.user, req.body), 201);
export const revokeInvitationController = respond('Invitation revoked', (req) => revokeInvitation(req.params.workspaceId, req.user._id, req.params.invitationId));
export const listMyInvitationsController = respond('Invitations retrieved', (req) => listMyInvitations(req.user).then((invitations) => ({ invitations })));
export const acceptInvitationController = respond('Invitation accepted', (req) => acceptInvitation(req.body.token, req.user).then((workspace) => ({ workspace })));
export const rejectInvitationController = respond('Invitation rejected', (req) => rejectInvitation(req.body.token, req.user));
