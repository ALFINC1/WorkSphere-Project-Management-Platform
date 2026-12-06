# WorkSphere Module 1 API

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

## Validation and status codes

- `400` validation or business validation error
- `401` missing, invalid, or expired authentication
- `403` authenticated user lacks role permission
- `409` duplicate account
- `429` login/register rate limit
- `500` unexpected server error
