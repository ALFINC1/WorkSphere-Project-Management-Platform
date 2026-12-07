# WorkSphere API

Base URL: `/api/v1`

All success responses use `success`, `message`, and `data`. Validation and API errors use `success: false`.

## Authentication

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register and start a session |
| POST | `/auth/login` | Public | Authenticate and start a session |
| POST | `/auth/refresh` | Refresh cookie | Rotate refresh token and issue access token |
| POST | `/auth/logout` | Bearer token | Revoke active refresh token family |
| GET | `/auth/me` | Bearer token | Get authenticated user |

Refresh tokens are delivered only in an HTTP-only cookie. Access tokens must be sent as `Authorization: Bearer <token>`.

## Profile

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/users/me` | Retrieve profile |
| PATCH | `/users/me` | Update full name, avatar, or job title |
| PATCH | `/users/me/password` | Change password and revoke sessions |

## Workspaces and teams

All workspace routes require a bearer access token. Workspace roles belong to the workspace and are independent of the platform-level user role.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/workspaces` | Authenticated | List workspaces the user belongs to |
| POST | `/workspaces` | Authenticated | Create a workspace; creator becomes Owner |
| GET | `/workspaces/:workspaceId` | Workspace member | Retrieve workspace details |
| PATCH | `/workspaces/:workspaceId` | Owner, Admin | Update name, description, or logo URL |
| DELETE | `/workspaces/:workspaceId` | Owner | Delete workspace and its invitations |
| GET | `/workspaces/:workspaceId/members` | Workspace member | List members and workspace roles |
| DELETE | `/workspaces/:workspaceId/members/:memberId` | Owner; Admin for Members only | Remove a member |
| PATCH | `/workspaces/:workspaceId/members/:memberId` | Owner | Set a member to Admin or Member |
| GET | `/workspaces/:workspaceId/invitations` | Owner, Admin | List invitations for a workspace |
| POST | `/workspaces/:workspaceId/invitations` | Owner, Admin | Invite by email; Owner may choose Admin or Member, Admin may invite Members only |
| DELETE | `/workspaces/:workspaceId/invitations/:invitationId` | Owner, Admin | Revoke a pending invitation |
| GET | `/workspaces/invitations/me` | Authenticated | List invitations addressed to the user's email |
| POST | `/workspaces/invitations/accept` | Authenticated invited email | Accept using `{ "token": "<invitation-token>" }` |
| POST | `/workspaces/invitations/reject` | Authenticated invited email | Reject using `{ "token": "<invitation-token>" }` |

Invitation tokens are generated from cryptographically secure random bytes. Only their SHA-256 hashes are persisted. Tokens expire after seven days, are single-use, and can only be accepted or rejected by a user whose authenticated email matches the invitation. A pending invitation is unique per workspace and email; expired invitations can be reissued. Invitation creation returns a shareable frontend URL; no email provider is configured.

### Workspace permission matrix

| Capability | Owner | Admin | Member |
|---|---:|---:|---:|
| View workspace and members | Yes | Yes | Yes |
| Update workspace settings | Yes | Yes | No |
| Delete workspace | Yes | No | No |
| Invite Members | Yes | Yes | No |
| Invite Admins | Yes | No | No |
| Revoke pending invitations | Yes | Yes | No |
| Remove Members | Yes | Yes | No |
| Remove Admins | Yes | No | No |
| Change Member/Admin roles | Yes | No | No |
| Remove or change the Owner | No | No | No |

New workspaces start with one Owner. Ownership transfer is not included.

## Projects

All project routes require authentication and a membership in the specified workspace. Projects are isolated by `workspaceId`; non-members cannot list or retrieve them.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/workspaces/:workspaceId/projects` | Workspace member | List projects with optional search, filtering, and sorting |
| POST | `/workspaces/:workspaceId/projects` | Workspace member | Create project; member becomes owner unless Owner/Admin assigns another workspace member |
| GET | `/workspaces/:workspaceId/projects/:projectId` | Workspace member | Retrieve project details and assigned members |
| PATCH | `/workspaces/:workspaceId/projects/:projectId` | Project owner, workspace Owner/Admin | Update project fields or transfer ownership (Owner/Admin only) |
| DELETE | `/workspaces/:workspaceId/projects/:projectId` | Project owner, workspace Owner/Admin | Delete project |
| POST | `/workspaces/:workspaceId/projects/:projectId/members` | Project owner, workspace Owner/Admin | Add `{ "memberId": "<workspace-user-id>" }` |
| DELETE | `/workspaces/:workspaceId/projects/:projectId/members/:memberId` | Project owner, workspace Owner/Admin | Remove an assigned project member |

Project fields: `name`, `description`, `status`, `priority`, `startDate`, `dueDate`, `ownerId`. Dates use `YYYY-MM-DD` or `null`; due dates cannot precede start dates. Status values are `planning`, `active`, `on_hold`, `completed`, and `archived`. Priority values are `low`, `medium`, `high`, and `urgent`.

List query parameters:

- `search`: full-text search across project name and description (maximum 100 characters)
- `status`, `priority`, `ownerId`: exact filters
- `sortBy`: `name`, `status`, `priority`, `startDate`, `dueDate`, `createdAt`, or `updatedAt`
- `order`: `asc` or `desc` (defaults to `updatedAt` descending)

### Project permission matrix

| Capability | Workspace Owner/Admin | Workspace Member |
|---|---|---|
| List and view all workspace projects | Yes | Yes |
| Create a project | Yes | Yes; becomes project owner |
| Edit/delete any project | Yes | No |
| Edit/delete owned projects | Yes | Yes |
| Manage project members | Yes | Owned projects only |
| Assign any workspace member as project owner | Yes | No |

Assigned project members have read-only access. Only users currently in the workspace can be assigned. Workspace member removal is blocked while that user owns projects; a workspace Owner/Admin must transfer those projects first. Removing a non-owner workspace member also removes their project assignments. Deleting a workspace deletes its projects.

## Validation and status codes

- `400` validation or business validation error
- `401` missing, invalid, or expired authentication
- `403` authenticated user lacks role permission
- `404` resource not found
- `409` duplicate account, duplicate pending invitation, or conflicting invitation state
- `410` invitation token expired
- `429` login/register rate limit
- `500` unexpected server error
