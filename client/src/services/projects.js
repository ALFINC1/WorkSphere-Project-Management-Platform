import api from './api';

export const getProjects = (workspaceId, params) => api.get(`/workspaces/${workspaceId}/projects`, { params });
export const getProject = (workspaceId, projectId) => api.get(`/workspaces/${workspaceId}/projects/${projectId}`);
export const createProject = (workspaceId, payload) => api.post(`/workspaces/${workspaceId}/projects`, payload);
export const updateProject = (workspaceId, projectId, payload) => api.patch(`/workspaces/${workspaceId}/projects/${projectId}`, payload);
export const deleteProject = (workspaceId, projectId) => api.delete(`/workspaces/${workspaceId}/projects/${projectId}`);
export const addProjectMember = (workspaceId, projectId, memberId) => api.post(`/workspaces/${workspaceId}/projects/${projectId}/members`, { memberId });
export const removeProjectMember = (workspaceId, projectId, memberId) => api.delete(`/workspaces/${workspaceId}/projects/${projectId}/members/${memberId}`);
