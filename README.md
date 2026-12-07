# WorkSphere

Team Project Management and Collaboration Platform.

## Implemented Modules

### Module 1: Foundation and authentication

Includes MongoDB setup, JWT and rotating refresh-token authentication, bcrypt passwords, protected profile APIs, role middleware, a responsive React authentication UI, and authenticated Socket.IO connection support.

### Module 2: Workspace and team management

Includes workspace CRUD, workspace-scoped Owner/Admin/Member permissions, member management, secure expiring invitations, and responsive workspace settings and team interfaces. Invitation links are generated for manual sharing; email delivery is not configured.

### Module 3: Project management

Includes workspace-scoped project CRUD, status and priority tracking, date ranges, owner and member assignment, access control, and project search/filter/sort.

Task management, Kanban boards, chat, advanced notifications, and comments are outside the implemented scope.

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
