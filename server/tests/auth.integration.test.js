import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { spawn } from 'child_process';
import { mkdtemp, rm } from 'fs/promises';
import os from 'os';
import path from 'path';
import { createApp } from '../src/app.js';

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
