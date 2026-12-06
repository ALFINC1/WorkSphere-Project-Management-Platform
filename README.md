# WorkSphere

Team Project Management and Collaboration Platform.

## Module 1 Scope

This implementation includes project foundation, MongoDB setup, JWT and rotating refresh-token authentication, bcrypt passwords, protected profile APIs, role middleware, a responsive React authentication UI, and authenticated Socket.IO connection support.

Workspace, project, task, Kanban, notification, and comment features are intentionally outside this module.

## Technology

- React, Vite, Tailwind CSS
- Node.js, Express
- MongoDB, Mongoose
- JWT, bcrypt
- Socket.IO
- Zod, Vitest, Supertest

## Installation

Prerequisites: Node.js 20+, npm 10+, and MongoDB (local or Atlas).

```bash
npm install
copy .env.example server\.env
copy client\.env.example client\.env
npm run dev
```

Update `server\.env` with valid MongoDB and JWT secrets.

## URLs

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Health: `http://localhost:5000/health`

## Scripts

```bash
npm run dev
npm run build
npm test
```

See [API documentation](docs/API.md) and [testing documentation](docs/TESTING.md).
