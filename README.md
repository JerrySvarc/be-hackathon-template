# Express backend exam starter

A JavaScript API with a sample equipment lending domain. Follow the actual exam brief when replacing the sample.

## Run locally

For local development, use Node.js 22.13+ on the 22 release line or Node.js 24+,
and Docker Compose.

```sh
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `SESSION_SECRET` in `.env` to the generated value, then run:

```sh
docker compose up -d --wait
npm run setup
npm start
```

The API runs at http://localhost:8889. Setup seeds PostgreSQL and MongoDB and can be run again without resetting existing data.

| Account    | Role   |
| ---------- | ------ |
| alice, bob | editor |
| viewer     | viewer |
| admin      | admin  |

All four accounts use `demo-pass` for local practice. Log in with `POST /auth/login` and send the returned session cookie on protected routes. POST and PATCH use JSON, including `{}` for logout and loan returns. See the [API contract](docs/openapi.json), also served at `GET /openapi.json`.

## Adapt the template

- Start at `app.js` for database wiring and `create-app.js` for Express middleware.
- Follow a request from `controller/api.js` to `abl/` for validation and access rules, then to `dao/` for queries and transactions.
- Change `db/schema.sql`, `scripts/setup.js` and `validation/schemas.js` when you replace the sample entities. See [architecture.md](architecture.md) for the stock and audit guarantees.
- After changing routes or schemas, update `docs/openapi.js` and run `node scripts/export-openapi.js`.

Run `npm test` for offline tests. After database setup, run `npm run test:integration` for the HTTP walkthrough on port 8890. See [test scenarios](unit-test-scenarios.md).

Run `npm run lint` and `npm run format:check` to check the code. Run `npm run format` to apply formatting.

Codex assisted with the sample implementation, tests, documentation and cleanup. Update this disclosure to reflect actual AI use for the exam.
