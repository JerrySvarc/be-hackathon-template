# Backend hackathon template

An independent JavaScript backend starter based on the original project's
Express **controller → ABL → DAO** structure. It includes a working implementation
of the supplied equipment-lending sample, so authentication, validation,
transactions and tests can be studied and adapted for a different exam domain.
No frontend is required.

**Start here:** [agent instructions](AGENTS.md), [architecture](architecture.md),
[API contract](docs/openapi.json), [test scenarios](unit-test-scenarios.md).

## Run from a clean clone

Requires Node.js 22+ with npm, Docker with Compose, and free ports 5433, 27018,
8889 (API) and 8890 (integration tests). Docker Desktop must be running.

```sh
git clone git@github.com:JerrySvarc/be-hackathon-template.git
cd be-hackathon-template
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy that generated value into `SESSION_SECRET` in `.env`, then:

```sh
docker compose up -d --wait
npm run setup
npm test
npm run test:integration
npm start
```

`npm start` serves `http://localhost:8889`. `npm run dev` restarts on source
changes. `npm run setup` is repeatable and preserves existing users and domain
data: tables and indexes are created if absent, seed identities use unique
usernames, and fixture rows have stable IDs. It seeds all four entities, including
an active loan owned by viewer and its audit event. Seeded accounts are:

| Username | Role | Local practice password |
| --- | --- | --- |
| alice | editor | demo-pass |
| bob | editor | demo-pass |
| viewer | viewer | demo-pass |
| admin | admin | demo-pass |

Passwords are stored as salted scrypt hashes. `.env` is ignored; `.env.example`
contains only intentionally public local demo configuration. Never reuse these
credentials outside local practice. To stop the databases while keeping data:
`docker compose stop`. `docker compose down` removes containers while keeping
volumes; `docker compose down -v` **deletes local database data**.

## Layers and adapting the template

```text
app.js                    composition: databases, ABL/DAO wiring, audit worker
create-app.js             Express, sessions, identity loading, error handler
controller/api.js         HTTP → use case → response/status
abl/auth-abl.js            login and public identity
abl/catalog-abl.js         validation, role/ownership rules, lending use cases
dao/                      PostgreSQL transactions and MongoDB audit access
validation/schemas.js     shared AJV schemas, strict inputs
middleware/auth.js        reusable identity and role checks
lib/                      application errors, password hashing
db/schema.sql             tables, constraints and query indexes
scripts/setup.js          repeatable schema and seed data
docs/openapi.js           contract generator using the same input schemas
test/                     offline unit tests, injected fake DAOs
scripts/integration.js    real HTTP + PostgreSQL + MongoDB walkthrough
```

Compared with the original project, ABL functions receive explicit inputs/user
instead of Express req/res; a single HTTP error handler replaces repeated
try/catch blocks. File DAOs are replaced with injected database DAOs. Keeping
HTTP outside the ABL makes business rules testable without a server or databases.

When the real exam brief arrives:

1. Make a requirement/role matrix and identify the atomic business invariant.
2. Rename or replace the sample entities in SQL and setup; keep authentication
   infrastructure if the brief allows local login.
3. Add input schemas first, then DAO methods and ABL use cases. Keep ownership
   checks in ABL and transaction safety in DAO.
4. Add thin routes and update the OpenAPI route table/response schemas.
5. Adapt unit tests and the real-database walkthrough to the actual rules.
6. Update architecture, role matrix, examples and limitations; regenerate the
   static contract with `node scripts/export-openapi.js`.

Do not submit an unchanged lending example for an unrelated assignment. Do not
use the original file DAO for a concurrency requirement. The exact exam brief
takes priority over this template; detailed agent guidance is in `AGENTS.md`.

## Authentication and access

Local login creates a server session in memory. The opaque session ID is in a
signed, HttpOnly, SameSite=Strict cookie named `exam.sid`; it is never in the URL.
Login regenerates the session to prevent fixation. Cookie expiry and a server
timestamp enforce a maximum 30-minute login lifetime. User/role is reloaded from
PostgreSQL on every authenticated request. Logout destroys the server session
and clears the cookie; a saved old cookie can no longer authenticate. Restarting
the server invalidates all sessions. There are no refresh tokens or IdP dependencies.

The app is intended for local HTTP practice. `NODE_ENV=production` enables Secure
cookies, which require HTTPS. The default in-memory session store is suitable for
the single local exam server, not a multi-process production deployment. JSON-only
mutations, no CORS enablement and SameSite=Strict cookies protect the intended
same-origin flow. A cross-origin frontend would require a deliberate CORS/CSRF design.

| Operation | Public | editor | viewer | admin |
| --- | --- | --- | --- | --- |
| Health, contract, login, list/get items and availability | yes | yes | yes | yes |
| Current identity, logout | — | yes | yes | yes |
| List own loans | — | yes | yes | yes |
| Get loan or its audit | — | own | own | any |
| Create loan / return active loan | — | own | no | no |
| Create/update item; list item's loans | — | no | no | yes |

Catalog/availability is public because it contains no user identities. Loan
lists and audit are protected because they include user IDs. Admin has the
manager operations expressly listed in the sample; it does not implicitly
inherit the editor's borrowing permission. Accounts are setup-only; there is no
registration, profile update, role update or audit-write endpoint.

## API examples

See the complete OpenAPI contract at `GET /openapi.json` or
[docs/openapi.json](docs/openapi.json). All POST/PATCH requests require
`Content-Type: application/json`, including `{}` for logout and return.
UUIDs, bodies and unsupported query parameters are validated; no pagination or
query filters are currently supported. PATCH must include at least one of
name/description/total. No input type coercion is performed.

```sh
curl http://localhost:8889/health
curl http://localhost:8889/items
curl -c alice.cookies -H 'Content-Type: application/json' \
  -d '{"username":"alice","password":"demo-pass"}' \
  http://localhost:8889/auth/login
curl -b alice.cookies http://localhost:8889/auth/me
curl -b alice.cookies -H 'Content-Type: application/json' \
  -d '{"itemId":"00000000-0000-4000-8000-000000000010"}' \
  http://localhost:8889/loans
curl -b alice.cookies http://localhost:8889/loans
```

Use the returned loan's ID in place of `LOAN_ID`:

```sh
curl -b alice.cookies -H 'Content-Type: application/json' -d '{}' \
  http://localhost:8889/loans/LOAN_ID/return
curl -b alice.cookies http://localhost:8889/loans/LOAN_ID/audit
curl -b alice.cookies -H 'Content-Type: application/json' -d '{}' \
  http://localhost:8889/auth/logout
```

Audit delivery normally takes up to one worker interval (one second at low load).
The audit endpoint returns Mongo events oldest first and may briefly return an
empty/incomplete list while delivery is pending. See architecture for failure policy.
Delete cookie jar files after practice; do not commit them.

## Errors and validation

Errors use `{ "error": { "code": "...", "message": "...", "details": [...] } }`.
`details` is present for AJV validation errors and contains schema paths/keywords,
not the submitted body. Unexpected exceptions are logged server-side; clients
receive only a generic message. A foreign private loan and a missing private loan
both return exactly `404 / notFound / Record not found`.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | invalidInput | Invalid schema, ID, query or malformed JSON |
| 401 | unauthenticated / invalidCredentials | Missing/expired login or wrong credentials |
| 403 | forbidden | Authenticated role cannot perform operation |
| 404 | notFound | No visible record, or unknown route |
| 409 | conflict | Stock exhausted, total too small, or loan already returned |
| 413 | payloadTooLarge | JSON body exceeds 16 KiB |
| 415 | unsupportedMediaType | Mutation is not application/json |
| 500 | internalError | Unexpected application or database failure |

Names must contain a non-whitespace character. AJV counts Unicode code points,
not JavaScript UTF-16 code units; the schema's lengths match PostgreSQL character
limits. Server-owned fields and any unknown attributes are rejected.

## Tests, provenance and limitations

`npm test` uses Node's built-in runner and fake DAOs: **no network or databases**.
`npm run test:integration` starts its own server on port 8890 with real configured
databases, creates unique fixtures, verifies four roles, ownership, validation,
concurrent stock limits/returns, audit and logout, then stops the server. It retains
fixtures for inspection. Run setup first. Execution evidence and scenario mapping
are in [unit-test-scenarios.md](unit-test-scenarios.md).

AI use: this starter, its sample implementation, documentation and tests were
prepared with Codex assistance. Work split for this template: Jerry supplied the
original project, sample brief and target repository; Codex implemented and
verified the template. Replace this paragraph with the actual team work split
and AI disclosure for the exam.

Scope: local exam backend, no frontend, production hosting, account management,
IdP or refresh tokens. SQL owns relational references; Mongo links are enforced
through the outbox rather than cross-database foreign keys. Audit is eventually
consistent. Lists are unpaginated for the small local dataset. Setup is suitable
for a fresh or unchanged schema, not a migration framework for evolving tables.
The stock invariant assumes all writes use the DAO locking protocol; arbitrary
manual SQL can bypass it. See architecture for rationale and tradeoffs.
