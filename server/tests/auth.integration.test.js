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
