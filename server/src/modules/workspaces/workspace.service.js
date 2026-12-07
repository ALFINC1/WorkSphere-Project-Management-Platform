import crypto from 'crypto';
import { AppError } from '../../errors/AppError.js';
import { env } from '../../config/env.js';
import { hashToken } from '../../services/token.service.js';
import { Project } from '../projects/project.model.js';
import { User } from '../users/user.model.js';
import { Invitation } from './invitation.model.js';
import { Workspace } from './workspace.model.js';

const invitationLifetimeMs = 7 * 24 * 60 * 60 * 1000;

const getWorkspace = async (workspaceId) => {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw new AppError('Workspace not found', 404);
  return workspace;
};

const getMembership = async (workspaceId, userId) => {
  const workspace = await getWorkspace(workspaceId);
  const membership = workspace.members.find((member) => member.userId.toString() === userId.toString());
  if (!membership) throw new AppError('You are not a member of this workspace', 403);
  return { workspace, membership };
};

const requireRole = (membership, roles) => {
  if (!roles.includes(membership.role)) throw new AppError('Forbidden', 403);
};

const populatedWorkspace = (workspaceId) => Workspace.findById(workspaceId)
  .populate('ownerId', 'fullName email avatar')
  .populate('members.userId', 'fullName email avatar');

const expireInvitations = async (filter) => {
  await Invitation.updateMany(
    { ...filter, status: 'pending', expiresAt: { $lte: new Date() } },
    { $set: { status: 'expired' } }
  );
};

export const listWorkspaces = async (userId) => {
  const workspaces = await Workspace.find({ 'members.userId': userId })
    .sort({ updatedAt: -1 })
    .populate('ownerId', 'fullName email avatar')
    .populate('members.userId', 'fullName email avatar');
  return workspaces;
};

export const createWorkspace = async (user, payload) => {
  const workspace = await Workspace.create({
    ...payload,
    ownerId: user._id,
    members: [{ userId: user._id, role: 'owner' }]
  });
  return populatedWorkspace(workspace._id);
};

export const getWorkspaceDetails = async (workspaceId, userId) => {
  await getMembership(workspaceId, userId);
  return populatedWorkspace(workspaceId);
};

export const updateWorkspace = async (workspaceId, userId, payload) => {
  const { workspace, membership } = await getMembership(workspaceId, userId);
  requireRole(membership, ['owner', 'admin']);
  Object.assign(workspace, payload);
  await workspace.save();
  return populatedWorkspace(workspaceId);
};

export const deleteWorkspace = async (workspaceId, userId) => {
  const { workspace, membership } = await getMembership(workspaceId, userId);
  requireRole(membership, ['owner']);
  await Promise.all([
    Invitation.deleteMany({ workspaceId: workspace._id }),
    Project.deleteMany({ workspaceId: workspace._id })
  ]);
  await workspace.deleteOne();
};

export const listMembers = async (workspaceId, userId) => {
  const { workspace } = await getMembership(workspaceId, userId);
  const populated = await populatedWorkspace(workspace._id);
  return populated.members;
};

export const removeMember = async (workspaceId, userId, memberId) => {
  const { workspace, membership } = await getMembership(workspaceId, userId);
  const target = workspace.members.find((member) => member.userId.toString() === memberId);
  if (!target) throw new AppError('Workspace member not found', 404);
  if (target.role === 'owner') throw new AppError('The workspace owner cannot be removed', 400);
  if (membership.role === 'admin' && target.role !== 'member') throw new AppError('Forbidden', 403);
  requireRole(membership, ['owner', 'admin']);
  const ownedProject = await Project.exists({ workspaceId: workspace._id, ownerId: memberId });
  if (ownedProject) throw new AppError('Transfer project ownership before removing this member', 409);
  await Project.updateMany({ workspaceId: workspace._id }, { $pull: { members: memberId } });
  workspace.members = workspace.members.filter((member) => member.userId.toString() !== memberId);
  await workspace.save();
};

export const updateMemberRole = async (workspaceId, userId, memberId, role) => {
  const { workspace, membership } = await getMembership(workspaceId, userId);
  requireRole(membership, ['owner']);
  const target = workspace.members.find((member) => member.userId.toString() === memberId);
  if (!target) throw new AppError('Workspace member not found', 404);
  if (target.role === 'owner') throw new AppError('Workspace ownership cannot be changed here', 400);
  target.role = role;
  await workspace.save();
  return target;
};

export const listWorkspaceInvitations = async (workspaceId, userId) => {
  const { workspace, membership } = await getMembership(workspaceId, userId);
  requireRole(membership, ['owner', 'admin']);
  await expireInvitations({ workspaceId: workspace._id });
  return Invitation.find({ workspaceId: workspace._id }).sort({ createdAt: -1 });
};

export const createInvitation = async (workspaceId, user, { email, role = 'member' }) => {
  const { workspace, membership } = await getMembership(workspaceId, user._id);
  requireRole(membership, ['owner', 'admin']);
  if (membership.role === 'admin' && role !== 'member') throw new AppError('Admins can invite Members only', 403);

  const invitedUser = await User.findOne({ email });
  if (invitedUser && workspace.members.some((member) => member.userId.toString() === invitedUser.id)) {
    throw new AppError('This user is already a workspace member', 409);
  }

  await expireInvitations({ workspaceId: workspace._id, email });
  const existing = await Invitation.findOne({ workspaceId: workspace._id, email, status: 'pending' });
  if (existing) throw new AppError('An invitation is already pending for this email', 409);

  const token = crypto.randomBytes(32).toString('hex');
  let invitation;
  try {
    invitation = await Invitation.create({
      workspaceId: workspace._id,
      email,
      role,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + invitationLifetimeMs),
      createdBy: user._id
    });
  } catch (error) {
    if (error.code === 11000) throw new AppError('An invitation is already pending for this email', 409);
    throw error;
  }

  const baseUrl = env.clientUrl.replace(/\/+$/, '');
  return {
    invitation,
    token,
    inviteUrl: `${baseUrl}/dashboard?invitation=${token}`
  };
};

export const revokeInvitation = async (workspaceId, userId, invitationId) => {
  const { workspace, membership } = await getMembership(workspaceId, userId);
  requireRole(membership, ['owner', 'admin']);
  const invitation = await Invitation.findOne({ _id: invitationId, workspaceId: workspace._id });
  if (!invitation) throw new AppError('Invitation not found', 404);
  if (invitation.status !== 'pending') throw new AppError('Only pending invitations can be revoked', 409);
  invitation.status = invitation.expiresAt <= new Date() ? 'expired' : 'revoked';
  await invitation.save();
};

export const listMyInvitations = async (user) => {
  await expireInvitations({ email: user.email });
  return Invitation.find({ email: user.email, status: 'pending' })
    .sort({ createdAt: -1 })
    .populate('workspaceId', 'name logo');
};

const resolveInvitation = async (token, user) => {
  const invitation = await Invitation.findOne({ tokenHash: hashToken(token) }).select('+tokenHash');
  if (!invitation) throw new AppError('Invitation not found or token is invalid', 404);
  if (invitation.email !== user.email) throw new AppError('This invitation belongs to another email address', 403);
  if (invitation.status !== 'pending') throw new AppError('This invitation is no longer pending', 409);
  if (invitation.expiresAt <= new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new AppError('This invitation has expired', 410);
  }
  return invitation;
};

export const acceptInvitation = async (token, user) => {
  const invitation = await resolveInvitation(token, user);
  const claimed = await Invitation.findOneAndUpdate(
    { _id: invitation._id, status: 'pending', expiresAt: { $gt: new Date() } },
    { $set: { status: 'accepted' } },
    { new: true }
  );
  if (!claimed) throw new AppError('This invitation is no longer pending', 409);

  try {
    const result = await Workspace.updateOne(
      { _id: invitation.workspaceId, 'members.userId': { $ne: user._id } },
      { $push: { members: { userId: user._id, role: invitation.role } } }
    );
    if (result.modifiedCount !== 1) {
      await Invitation.updateOne({ _id: invitation._id, status: 'accepted' }, { $set: { status: 'pending' } });
      throw new AppError('You are already a member of this workspace', 409);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    await Invitation.updateOne({ _id: invitation._id, status: 'accepted' }, { $set: { status: 'pending' } });
    throw error;
  }
  return populatedWorkspace(invitation.workspaceId);
};

export const rejectInvitation = async (token, user) => {
  const invitation = await resolveInvitation(token, user);
  const result = await Invitation.updateOne(
    { _id: invitation._id, status: 'pending', expiresAt: { $gt: new Date() } },
    { $set: { status: 'rejected' } }
  );
  if (result.modifiedCount !== 1) throw new AppError('This invitation is no longer pending', 409);
};

export { getMembership as getWorkspaceMembership };
