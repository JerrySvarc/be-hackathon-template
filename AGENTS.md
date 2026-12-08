# Instructions for the agent implementing the exam solution

This repository is a JavaScript backend starter based on an existing Express
controller → ABL → DAO project. The lending domain demonstrates a sample exam.
It is not the final exam brief. Read the actual assignment supplied by the user
before changing models, roles, endpoints, or business rules. Follow the exam's
rules about permitted AI assistance and disclose actual AI use in README.

## First steps

1. Read README.md, architecture.md, unit-test-scenarios.md, and the actual brief.
2. Inspect git status and preserve the user's existing work.
3. Make a short requirement checklist: entities, validation, roles, ownership,
   state transitions, atomic invariants, audit, setup, documentation, tests.
4. Implement the assigned domain. Remove obsolete sample behavior and update
   its tests, seeds, and documentation together. Ask only about blocking ambiguity;
   choose simple, documented defaults for routine implementation decisions.

## Preserve the boundaries

- `controller/api.js`: HTTP paths, request/response mapping, session lifecycle,
  statuses. Keep controllers thin; wrap async Express 4 handlers with `wrap`.
- `abl/`: use cases, schema validation, authorization, ownership, application
  decisions. Functions take explicit inputs and an authenticated user, not req/res.
- `dao/`: parameterized SQL, transactions, persistence mapping and Mongo queries.
  DAOs must not depend on Express. Inject them into ABL factories for offline tests.
- `validation/schemas.js`: shared AJV schemas; validate body, IDs, query/operation
  parameters. Reject additional fields and empty PATCH. Check whitespace-only
  strings and Unicode character limits. Do not silently coerce input types.
- `middleware/`, `lib/`: reusable access checks, error classes and password hashing.
- `db/schema.sql`, `scripts/setup.js`: repeatable schema, indexes and all-entity seeds.
- `docs/openapi.js`: API contracts; keep route table and response schemas current.

## Non-negotiable correctness rules

- Server chooses IDs, ownership, timestamps and initial state. Never trust
  userId, ownerId, role, author, createdAt, or status from a mutation body.
- Resolve the authenticated user and current role server-side. Enforce roles
  and ownership in every protected use case, including nested audit reads.
- Foreign and missing private records must yield the same 404 body. Do not leak
  passwords, password hashes, session cookies, tokens, SQL, or stack traces.
- Keep password hashes salted; use Node scrypt helpers. Regenerate sessions
  at login, preserve expiry checks, and destroy sessions on logout. Never add
  a development authentication bypass to the delivered application.
- Every mutation affecting an invariant must participate in its database
  concurrency strategy. The sample locks the item row before counting stock,
  creating loans, returning loans or changing total. Do not replace this with an
  unlocked read followed by a write. Transactions use READ COMMITTED.
- SQL values use `$1` parameters. Allowlist dynamic identifiers if ever needed.
- Audit insertion and domain mutation share a SQL transaction via the outbox.
  Mongo delivery is idempotent and retries. Do not claim cross-database atomicity.
  Document any different failure policy required by the actual assignment.
- Keep secrets in local .env; only .env.example is tracked. Local demo passwords
  and database credentials are intentionally public, never production credentials.

## Implement a new use case

1. Add/change schema and indexes, then update repeatable seed data.
2. Add AJV schemas, explicitly listing allowed and required fields.
3. Add DAO methods and transactions needed for atomic rules.
4. Add ABL methods: access checks, validation, ownership, then DAO calls.
5. Add controller routes and matching OpenAPI entries/response schemas.
6. Add offline unit tests for success, validation, no identity, forbidden role,
   ownership and applicable state transitions. Test behavior, not implementation.
7. Update the real-database API walkthrough, architecture and README.

## Verification and delivery

- `npm ci`; create `.env` from `.env.example` with a random SESSION_SECRET.
- `docker compose up -d --wait`; `npm run setup` (repeat it to check idempotence).
- `npm test` must run without network or database access.
- `npm run test:integration` starts its own server on port 8890 and uses real
  databases. Adapt its assertions to the actual exam. Keep concurrency checks
  when the brief contains resource limits or one-time transitions.
- `npm start` starts the deliverable on the configured port (default 8889).
- Generate the static contract when routes/schemas change:
  `node scripts/export-openapi.js`.
- Inspect the diff, ignored secret files, lockfile, fresh-clone instructions and
  documentation consistency. Report checks actually run and concrete limitations.
  Never invent passing tests or database evidence.
- Do not add a frontend, TypeScript, external IdP, refresh tokens, deployment,
  or dependencies that do not help satisfy the assigned brief.
- Do not spawn other agents unless the user explicitly authorizes delegation.
- Do not push commits after the exam submission deadline/final commit. During
  the exam, get the user's delivery instructions; this file does not grant
  authority to publish work or to use any stored credentials.

## Suggested 210-minute budget

Use this as a guide, adjusting to the actual task: 0–20 min requirements and setup;
20–55 min schema, seeds and DAO; 55–110 min ABL and API; 110–140 min authentication
and access review; 140–175 min tests and real API walkthrough; 175–200 min docs and
clean-clone verification; final 10 min submission. Prioritize a verified end-to-end
flow early and keep an explicit list of incomplete requirements.
