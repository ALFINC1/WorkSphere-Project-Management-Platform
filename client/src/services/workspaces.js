import api from './api';

export const getWorkspaces = () => api.get('/workspaces');
export const createWorkspace = (payload) => api.post('/workspaces', payload);
export const getWorkspace = (workspaceId) => api.get(`/workspaces/${workspaceId}`);
export const updateWorkspace = (workspaceId, payload) => api.patch(`/workspaces/${workspaceId}`, payload);
export const deleteWorkspace = (workspaceId) => api.delete(`/workspaces/${workspaceId}`);
export const getMembers = (workspaceId) => api.get(`/workspaces/${workspaceId}/members`);
export const removeMember = (workspaceId, memberId) => api.delete(`/workspaces/${workspaceId}/members/${memberId}`);
export const updateMemberRole = (workspaceId, memberId, role) => api.patch(`/workspaces/${workspaceId}/members/${memberId}`, { role });
export const getWorkspaceInvitations = (workspaceId) => api.get(`/workspaces/${workspaceId}/invitations`);
export const createInvitation = (workspaceId, payload) => api.post(`/workspaces/${workspaceId}/invitations`, payload);
export const revokeInvitation = (workspaceId, invitationId) => api.delete(`/workspaces/${workspaceId}/invitations/${invitationId}`);
export const getMyInvitations = () => api.get('/workspaces/invitations/me');
export const acceptInvitation = (token) => api.post('/workspaces/invitations/accept', { token });
export const rejectInvitation = (token) => api.post('/workspaces/invitations/reject', { token });
