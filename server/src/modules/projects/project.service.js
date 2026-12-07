import { AppError } from '../../errors/AppError.js';
import { getWorkspaceMembership } from '../workspaces/workspace.service.js';
import { Project } from './project.model.js';

const privilegedRoles = ['owner', 'admin'];

const requireProjectManager = (project, workspaceRole, userId) => {
  if (!privilegedRoles.includes(workspaceRole) && project.ownerId.toString() !== userId.toString()) {
    throw new AppError('Forbidden', 403);
  }
};

const getProject = async (workspaceId, projectId) => {
  const project = await Project.findOne({ _id: projectId, workspaceId });
  if (!project) throw new AppError('Project not found', 404);
  return project;
};

const populatedProject = (projectId, workspaceId) => Project.findOne({ _id: projectId, workspaceId })
  .populate('ownerId', 'fullName email avatar')
  .populate('members', 'fullName email avatar');

const validateProjectOwner = (workspace, ownerId) => {
  const isWorkspaceMember = workspace.members.some((member) => member.userId.toString() === ownerId.toString());
  if (!isWorkspaceMember) throw new AppError('Project owner must be a workspace member', 400);
};

const validateDateRange = (startDate, dueDate) => {
  if (startDate && dueDate && dueDate < startDate) {
    throw new AppError('Due date must be on or after the start date', 400);
  }
};

export const listProjects = async (workspaceId, userId, filters) => {
  await getWorkspaceMembership(workspaceId, userId);
  const {
    search,
    status,
    priority,
    ownerId,
    sortBy = 'updatedAt',
    order = 'desc'
  } = filters;
  const query = { workspaceId };
  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (ownerId) query.ownerId = ownerId;
  if (search) query.$text = { $search: search };

  const projects = await Project.find(query)
    .sort({ [sortBy]: order === 'asc' ? 1 : -1 })
    .populate('ownerId', 'fullName email avatar')
    .populate('members', 'fullName email avatar');
  return projects;
};

export const createProject = async (workspaceId, user, payload) => {
  const { workspace, membership } = await getWorkspaceMembership(workspaceId, user._id);
  const ownerId = payload.ownerId || user._id;
  if (!privilegedRoles.includes(membership.role) && ownerId.toString() !== user._id.toString()) {
    throw new AppError('Members can only create projects they own', 403);
  }
  validateProjectOwner(workspace, ownerId);
  validateDateRange(payload.startDate, payload.dueDate);

  const project = await Project.create({
    ...payload,
    workspaceId: workspace._id,
    ownerId,
    members: []
  });
  return populatedProject(project._id, workspace._id);
};

export const getProjectDetails = async (workspaceId, projectId, userId) => {
  await getWorkspaceMembership(workspaceId, userId);
  await getProject(workspaceId, projectId);
  return populatedProject(projectId, workspaceId);
};

export const updateProject = async (workspaceId, projectId, userId, payload) => {
  const { workspace, membership } = await getWorkspaceMembership(workspaceId, userId);
  const project = await getProject(workspace._id, projectId);
  requireProjectManager(project, membership.role, userId);

  if (payload.ownerId && !privilegedRoles.includes(membership.role) &&
      payload.ownerId.toString() !== project.ownerId.toString()) {
    throw new AppError('Only workspace Owners and Admins can transfer project ownership', 403);
  }
  const nextOwnerId = payload.ownerId || project.ownerId;
  validateProjectOwner(workspace, nextOwnerId);
  const nextStartDate = payload.startDate === undefined ? project.startDate : payload.startDate;
  const nextDueDate = payload.dueDate === undefined ? project.dueDate : payload.dueDate;
  validateDateRange(nextStartDate, nextDueDate);

  Object.assign(project, payload);
  if (payload.ownerId) {
    project.members = project.members.filter((member) => member.toString() !== payload.ownerId);
  }
  await project.save();
  return populatedProject(project._id, workspace._id);
};

export const deleteProject = async (workspaceId, projectId, userId) => {
  const { workspace, membership } = await getWorkspaceMembership(workspaceId, userId);
  const project = await getProject(workspace._id, projectId);
  requireProjectManager(project, membership.role, userId);
  await project.deleteOne();
};

export const addProjectMember = async (workspaceId, projectId, userId, memberId) => {
  const { workspace, membership } = await getWorkspaceMembership(workspaceId, userId);
  const project = await getProject(workspace._id, projectId);
  requireProjectManager(project, membership.role, userId);
  const isWorkspaceMember = workspace.members.some((member) => member.userId.toString() === memberId);
  if (!isWorkspaceMember) throw new AppError('Project members must belong to this workspace', 400);
  if (project.ownerId.toString() === memberId) throw new AppError('The project owner is managed separately', 400);
  await Project.updateOne({ _id: project._id }, { $addToSet: { members: memberId } });
  return populatedProject(project._id, workspace._id);
};

export const removeProjectMember = async (workspaceId, projectId, userId, memberId) => {
  const { workspace, membership } = await getWorkspaceMembership(workspaceId, userId);
  const project = await getProject(workspace._id, projectId);
  requireProjectManager(project, membership.role, userId);
  if (project.ownerId.toString() === memberId) throw new AppError('The project owner cannot be removed as a member', 400);
  if (!project.members.some((member) => member.toString() === memberId)) {
    throw new AppError('Project member not found', 404);
  }
  await Project.updateOne({ _id: project._id }, { $pull: { members: memberId } });
  return populatedProject(project._id, workspace._id);
};
