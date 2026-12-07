import {
  addProjectMember,
  createProject,
  deleteProject,
  getProjectDetails,
  listProjects,
  removeProjectMember,
  updateProject
} from './project.service.js';

const respond = (message, action, status = 200) => async (req, res, next) => {
  try {
    const result = await action(req);
    res.status(status).json({ success: true, message, data: result ?? null });
  } catch (error) {
    next(error);
  }
};

export const listProjectsController = respond('Projects retrieved', (req) => listProjects(
  req.params.workspaceId,
  req.user._id,
  req.query
).then((projects) => ({ projects })));

export const createProjectController = respond('Project created', (req) => createProject(
  req.params.workspaceId,
  req.user,
  req.body
).then((project) => ({ project })), 201);

export const getProjectController = respond('Project retrieved', (req) => getProjectDetails(
  req.params.workspaceId,
  req.params.projectId,
  req.user._id
).then((project) => ({ project })));

export const updateProjectController = respond('Project updated', (req) => updateProject(
  req.params.workspaceId,
  req.params.projectId,
  req.user._id,
  req.body
).then((project) => ({ project })));

export const deleteProjectController = respond('Project deleted', (req) => deleteProject(
  req.params.workspaceId,
  req.params.projectId,
  req.user._id
));

export const addProjectMemberController = respond('Project member added', (req) => addProjectMember(
  req.params.workspaceId,
  req.params.projectId,
  req.user._id,
  req.body.memberId
).then((project) => ({ project })), 201);

export const removeProjectMemberController = respond('Project member removed', (req) => removeProjectMember(
  req.params.workspaceId,
  req.params.projectId,
  req.user._id,
  req.params.memberId
).then((project) => ({ project })));
