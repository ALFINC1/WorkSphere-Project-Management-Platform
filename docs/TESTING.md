# WorkSphere Testing

Run backend integration tests:

```bash
npm test
```

The integration suite uses Supertest and a local MongoDB server. It covers:

- valid registration
- duplicate registration
- valid and invalid login
- JWT-protected routes
- profile retrieval and updates
- password changes
- logout and refresh revocation
- workspace creation, listing, updates, and deletion
- workspace ownership and non-member access
- invitation token generation, duplicate prevention, acceptance, rejection, and expiry/reissue
- member listing and removal
- Owner/Admin/Member permission enforcement
- project CRUD, workspace isolation, search/filter/sort, and date validation
- project owner/member assignment, role permissions, and workspace member removal constraints
- project cleanup when a workspace is deleted

Build the responsive client:

```bash
npm run build
```
