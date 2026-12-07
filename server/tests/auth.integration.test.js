import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { spawn } from 'child_process';
import { mkdtemp, rm } from 'fs/promises';
import os from 'os';
import path from 'path';
import { createApp } from '../src/app.js';
import { Invitation } from '../src/modules/workspaces/invitation.model.js';
import { Project } from '../src/modules/projects/project.model.js';
import { User } from '../src/modules/users/user.model.js';
import { signAccessToken } from '../src/services/token.service.js';

let app;
let mongoProcess;
let mongoDir;

beforeAll(async () => {
  mongoDir = await mkdtemp(path.join(os.tmpdir(), 'worksphere-mongo-'));
  mongoProcess = spawn('C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe', [
    '--dbpath', mongoDir,
    '--port', '27018',
    '--bind_ip', '127.0.0.1',
    '--quiet'
  ], { stdio: 'ignore' });

  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      await mongoose.connect('mongodb://127.0.0.1:27018/worksphere_test');
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  if (mongoose.connection.readyState !== 1) throw new Error('Could not start local MongoDB test server');
  app = createApp();
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoProcess && mongoProcess.exitCode === null) {
    await new Promise((resolve) => {
      mongoProcess.once('exit', resolve);
      mongoProcess.kill();
      setTimeout(resolve, 3000);
    });
  }
  if (mongoDir) await rm(mongoDir, { recursive: true, force: true });
});

describe('Module 1 authentication', () => {
  it('registers a valid user, rejects duplicate email, and returns no password hash', async () => {
    const agent = request(app);
    const payload = { fullName: 'Ada Lovelace', email: 'ada@example.com', password: 'SecurePass123', passwordConfirmation: 'SecurePass123' };
    const first = await agent.post('/api/v1/auth/register').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.accessToken).toBeTruthy();
    expect(first.body.data.user.passwordHash).toBeUndefined();

    const duplicate = await agent.post('/api/v1/auth/register').send(payload);
    expect(duplicate.status).toBe(409);
  });

  it('logs in valid users and rejects invalid credentials', async () => {
    const valid = await request(app).post('/api/v1/auth/login').send({ email: 'ada@example.com', password: 'SecurePass123' });
    expect(valid.status).toBe(200);
    const invalid = await request(app).post('/api/v1/auth/login').send({ email: 'ada@example.com', password: 'WrongPass123' });
    expect(invalid.status).toBe(401);
  });

  it('verifies JWT and protects profile routes', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email: 'ada@example.com', password: 'SecurePass123' });
    const token = login.body.data.accessToken;
    const missing = await request(app).get('/api/v1/users/me');
    expect(missing.status).toBe(401);
    const me = await request(app).get('/api/v1/users/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
  });

  it('updates the profile and changes the password', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email: 'ada@example.com', password: 'SecurePass123' });
    const token = login.body.data.accessToken;
    const profile = await request(app).patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Ada Byron', jobTitle: 'Software Engineer' });
    expect(profile.status).toBe(200);
    expect(profile.body.data.user.jobTitle).toBe('Software Engineer');

    const password = await request(app).patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'SecurePass123', newPassword: 'EvenMoreSecure123', newPasswordConfirmation: 'EvenMoreSecure123' });
    expect(password.status).toBe(200);
  });

  it('logs out and rejects subsequent refresh', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email: 'ada@example.com', password: 'EvenMoreSecure123' });
    const cookie = login.headers['set-cookie'];
    const logout = await request(app).post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`)
      .set('Cookie', cookie);
    expect(logout.status).toBe(200);
    const refresh = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(refresh.status).toBe(401);
  });
});

const registerAccount = async (email, fullName) => {
  const user = await User.create({
    fullName,
    email,
    passwordHash: await bcrypt.hash('SecurePass123', 4)
  });
  return { token: signAccessToken(user), user };
};

const withAuth = (token) => ({ Authorization: `Bearer ${token}` });

describe('Module 2 workspace and team management', () => {
  it('creates, lists, updates, and deletes workspaces with owner-only deletion', async () => {
    const owner = await registerAccount('workspace-owner@example.com', 'Workspace Owner');
    const other = await registerAccount('workspace-other@example.com', 'Other User');
    const created = await request(app).post('/api/v1/workspaces')
      .set(withAuth(owner.token))
      .send({ name: 'Design Team', description: 'Shared design work', logo: 'https://example.com/logo.png' });

    expect(created.status).toBe(201);
    const workspaceId = created.body.data.workspace.id;
    expect(created.body.data.workspace.members[0].role).toBe('owner');
    expect((await request(app).get('/api/v1/workspaces').set(withAuth(owner.token))).body.data.workspaces).toHaveLength(1);
    expect((await request(app).get('/api/v1/workspaces').set(withAuth(other.token))).body.data.workspaces).toHaveLength(0);

    const forbiddenRead = await request(app).get(`/api/v1/workspaces/${workspaceId}`).set(withAuth(other.token));
    expect(forbiddenRead.status).toBe(403);
    const forbiddenDelete = await request(app).delete(`/api/v1/workspaces/${workspaceId}`).set(withAuth(other.token));
    expect(forbiddenDelete.status).toBe(403);
    const updated = await request(app).patch(`/api/v1/workspaces/${workspaceId}`)
      .set(withAuth(owner.token)).send({ name: 'Design Studio' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.workspace.name).toBe('Design Studio');

    const deleted = await request(app).delete(`/api/v1/workspaces/${workspaceId}`).set(withAuth(owner.token));
    expect(deleted.status).toBe(200);
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}`).set(withAuth(owner.token))).status).toBe(404);
  });

  it('enforces owner/admin/member permissions for invitations and membership', async () => {
    const owner = await registerAccount('team-owner@example.com', 'Team Owner');
    const admin = await registerAccount('team-admin@example.com', 'Team Admin');
    const member = await registerAccount('team-member@example.com', 'Team Member');
    const outsider = await registerAccount('team-outsider@example.com', 'Team Outsider');
    const created = await request(app).post('/api/v1/workspaces')
      .set(withAuth(owner.token)).send({ name: 'Product Team' });
    const workspaceId = created.body.data.workspace.id;

    const adminInvite = await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(owner.token)).send({ email: admin.user.email, role: 'admin' });
    expect(adminInvite.status).toBe(201);
    expect(adminInvite.body.data.invitation.tokenHash).toBeUndefined();
    expect(adminInvite.body.data.token).toMatch(/^[a-f\d]{64}$/i);
    expect((await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(owner.token)).send({ email: admin.user.email, role: 'admin' })).status).toBe(409);

    const wrongAccount = await request(app).post('/api/v1/workspaces/invitations/accept')
      .set(withAuth(outsider.token)).send({ token: adminInvite.body.data.token });
    expect(wrongAccount.status).toBe(403);
    const acceptedAdmin = await request(app).post('/api/v1/workspaces/invitations/accept')
      .set(withAuth(admin.token)).send({ token: adminInvite.body.data.token });
    expect(acceptedAdmin.status).toBe(200);
    expect(acceptedAdmin.body.data.workspace.members.find((item) => item.userId.email === admin.user.email).role).toBe('admin');

    const memberInvite = await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(admin.token)).send({ email: member.user.email });
    expect(memberInvite.status).toBe(201);
    expect((await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(admin.token)).send({ email: outsider.user.email, role: 'admin' })).status).toBe(403);
    const acceptedMember = await request(app).post('/api/v1/workspaces/invitations/accept')
      .set(withAuth(member.token)).send({ token: memberInvite.body.data.token });
    expect(acceptedMember.status).toBe(200);

    expect((await request(app).patch(`/api/v1/workspaces/${workspaceId}`)
      .set(withAuth(admin.token)).send({ description: 'Admin can manage settings' })).status).toBe(200);
    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}`).set(withAuth(admin.token))).status).toBe(403);
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}/invitations`).set(withAuth(member.token))).status).toBe(403);

    const memberId = member.user.id;
    expect((await request(app).patch(`/api/v1/workspaces/${workspaceId}/members/${memberId}`)
      .set(withAuth(admin.token)).send({ role: 'admin' })).status).toBe(403);
    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}/members/${admin.user.id}`)
      .set(withAuth(admin.token))).status).toBe(403);
    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}/members/${memberId}`)
      .set(withAuth(admin.token))).status).toBe(200);

    expect((await request(app).patch(`/api/v1/workspaces/${workspaceId}/members/${admin.user.id}`)
      .set(withAuth(owner.token)).send({ role: 'member' })).status).toBe(200);
    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}/members/${owner.user.id}`)
      .set(withAuth(owner.token))).status).toBe(400);
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}/members`).set(withAuth(outsider.token))).status).toBe(403);
  });

  it('allows invitation rejection and expires pending invitations before reuse', async () => {
    const owner = await registerAccount('invite-owner@example.com', 'Invite Owner');
    const invitee = await registerAccount('invitee@example.com', 'Invitee');
    const created = await request(app).post('/api/v1/workspaces')
      .set(withAuth(owner.token)).send({ name: 'Invitation Team' });
    const workspaceId = created.body.data.workspace.id;
    const first = await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(owner.token)).send({ email: invitee.user.email });

    const rejected = await request(app).post('/api/v1/workspaces/invitations/reject')
      .set(withAuth(invitee.token)).send({ token: first.body.data.token });
    expect(rejected.status).toBe(200);
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}/members`).set(withAuth(invitee.token))).status).toBe(403);

    const second = await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(owner.token)).send({ email: invitee.user.email });
    await Invitation.updateOne({ _id: second.body.data.invitation.id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredAcceptance = await request(app).post('/api/v1/workspaces/invitations/accept')
      .set(withAuth(invitee.token)).send({ token: second.body.data.token });
    expect(expiredAcceptance.status).toBe(410);
    const third = await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .set(withAuth(owner.token)).send({ email: invitee.user.email });
    expect(third.status).toBe(201);

    const invalidToken = await request(app).post('/api/v1/workspaces/invitations/accept')
      .set(withAuth(invitee.token)).send({ token: 'not-a-token' });
    expect(invalidToken.status).toBe(400);
  });
});

describe('Module 3 project management', () => {
  it('creates, filters, searches, sorts, updates, and deletes workspace projects', async () => {
    const owner = await registerAccount('project-owner@example.com', 'Project Owner');
    const outsider = await registerAccount('project-outsider@example.com', 'Project Outsider');
    const createdWorkspace = await request(app).post('/api/v1/workspaces')
      .set(withAuth(owner.token)).send({ name: 'Project Workspace' });
    const workspaceId = createdWorkspace.body.data.workspace.id;

    const alpha = await request(app).post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set(withAuth(owner.token))
      .send({
        name: 'Alpha Roadmap',
        description: 'First roadmap',
        status: 'active',
        priority: 'urgent',
        startDate: '2026-01-01',
        dueDate: '2026-02-01'
      });
    expect(alpha.status).toBe(201);
    expect(alpha.body.data.project.ownerId.id).toBe(owner.user.id);
    expect(alpha.body.data.project.status).toBe('active');

    const beta = await request(app).post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set(withAuth(owner.token)).send({ name: 'Beta Release', status: 'completed', priority: 'low' });
    expect(beta.status).toBe(201);

    const filtered = await request(app).get(`/api/v1/workspaces/${workspaceId}/projects`)
      .query({ search: 'Alpha', status: 'active', priority: 'urgent', sortBy: 'name', order: 'asc' })
      .set(withAuth(owner.token));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.projects.map((project) => project.name)).toEqual(['Alpha Roadmap']);

    const sorted = await request(app).get(`/api/v1/workspaces/${workspaceId}/projects?sortBy=name&order=asc`)
      .set(withAuth(owner.token));
    expect(sorted.body.data.projects.map((project) => project.name)).toEqual(['Alpha Roadmap', 'Beta Release']);

    const invalidDates = await request(app).post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set(withAuth(owner.token)).send({ name: 'Invalid Dates', startDate: '2026-03-01', dueDate: '2026-02-01' });
    expect(invalidDates.status).toBe(400);

    const forbiddenList = await request(app).get(`/api/v1/workspaces/${workspaceId}/projects`).set(withAuth(outsider.token));
    expect(forbiddenList.status).toBe(403);
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}/projects`)).status).toBe(401);

    const projectId = alpha.body.data.project.id;
    const updated = await request(app).patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .set(withAuth(owner.token)).send({ status: 'on_hold', priority: 'high' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.project.status).toBe('on_hold');
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`).set(withAuth(outsider.token))).status).toBe(403);

    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .set(withAuth(owner.token))).status).toBe(200);
    expect(await Project.exists({ _id: projectId })).toBeNull();
  });

  it('enforces project ownership, workspace roles, member assignment, and workspace membership cleanup', async () => {
    const workspaceOwner = await registerAccount('project-ws-owner@example.com', 'Workspace Owner');
    const workspaceAdmin = await registerAccount('project-ws-admin@example.com', 'Workspace Admin');
    const projectOwner = await registerAccount('project-member-owner@example.com', 'Project Owner');
    const projectMember = await registerAccount('project-assigned-member@example.com', 'Project Member');
    const outsider = await registerAccount('project-nonmember@example.com', 'Project Outsider');
    const createdWorkspace = await request(app).post('/api/v1/workspaces')
      .set(withAuth(workspaceOwner.token)).send({ name: 'Project Roles Workspace' });
    const workspaceId = createdWorkspace.body.data.workspace.id;

    for (const [user, role] of [[workspaceAdmin, 'admin'], [projectOwner, 'member'], [projectMember, 'member']]) {
      const invitation = await request(app).post(`/api/v1/workspaces/${workspaceId}/invitations`)
        .set(withAuth(workspaceOwner.token)).send({ email: user.user.email, role });
      expect(invitation.status).toBe(201);
      expect((await request(app).post('/api/v1/workspaces/invitations/accept')
        .set(withAuth(user.token)).send({ token: invitation.body.data.token })).status).toBe(200);
    }

    const createdProject = await request(app).post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set(withAuth(projectOwner.token)).send({ name: 'Member-owned Project' });
    const projectId = createdProject.body.data.project.id;
    expect(createdProject.body.data.project.ownerId.id).toBe(projectOwner.user.id);

    const added = await request(app).post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`)
      .set(withAuth(projectOwner.token)).send({ memberId: projectMember.user.id });
    expect(added.status).toBe(201);
    expect(added.body.data.project.members.map((person) => person.id)).toContain(projectMember.user.id);

    expect((await request(app).patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .set(withAuth(projectMember.token)).send({ status: 'active' })).status).toBe(403);
    expect((await request(app).post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`)
      .set(withAuth(projectOwner.token)).send({ memberId: outsider.user.id })).status).toBe(400);

    const blockedRemoval = await request(app).delete(`/api/v1/workspaces/${workspaceId}/members/${projectOwner.user.id}`)
      .set(withAuth(workspaceOwner.token));
    expect(blockedRemoval.status).toBe(409);

    expect((await request(app).patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .set(withAuth(projectOwner.token)).send({ ownerId: workspaceAdmin.user.id })).status).toBe(403);

    const adminUpdate = await request(app).patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}`)
      .set(withAuth(workspaceAdmin.token)).send({ status: 'active', ownerId: workspaceAdmin.user.id });
    expect(adminUpdate.status).toBe(200);
    expect(adminUpdate.body.data.project.ownerId.id).toBe(workspaceAdmin.user.id);
    expect(adminUpdate.body.data.project.members.map((person) => person.id)).not.toContain(workspaceAdmin.user.id);

    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${projectMember.user.id}`)
      .set(withAuth(projectOwner.token))).status).toBe(403);
    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${projectMember.user.id}`)
      .set(withAuth(workspaceAdmin.token))).status).toBe(200);

    const removed = await request(app).delete(`/api/v1/workspaces/${workspaceId}/members/${projectOwner.user.id}`)
      .set(withAuth(workspaceOwner.token));
    expect(removed.status).toBe(200);
    expect((await request(app).get(`/api/v1/workspaces/${workspaceId}/projects`).set(withAuth(projectOwner.token))).status).toBe(403);
  });

  it('removes project records when the owning workspace is deleted', async () => {
    const owner = await registerAccount('project-delete-owner@example.com', 'Delete Owner');
    const createdWorkspace = await request(app).post('/api/v1/workspaces')
      .set(withAuth(owner.token)).send({ name: 'Cascade Workspace' });
    const workspaceId = createdWorkspace.body.data.workspace.id;
    const createdProject = await request(app).post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set(withAuth(owner.token)).send({ name: 'Cascade Project' });
    const projectId = createdProject.body.data.project.id;

    expect((await request(app).delete(`/api/v1/workspaces/${workspaceId}`).set(withAuth(owner.token))).status).toBe(200);
    expect(await Project.exists({ _id: projectId })).toBeNull();
  });
});
