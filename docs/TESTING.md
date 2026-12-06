# Module 1 Testing

Run backend tests:

```bash
npm test
```

The integration suite uses `mongodb-memory-server` and Supertest. It covers:

- valid registration
- duplicate registration
- valid and invalid login
- JWT-protected routes
- profile retrieval and updates
- password changes
- logout and refresh revocation
