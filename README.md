# Express backend starter

The backend lives in `server/`, following the layout of the reference project.
Use the assignment to decide which resources, persistence, and access rules to add.

## Run locally

Use Node.js 22.13+ on the 22 release line or Node.js 24+.

```sh
cd server
npm ci
npm start
```

Open [the status endpoint](http://localhost:8889/) or
[Swagger UI](http://localhost:8889/api-docs/). The server uses port 8889 by default.
Set `PORT` in the shell to use a different port.

## Local authentication

The starter provides `POST /auth/login`, `GET /auth/me`, and `POST /auth/logout`.
The status endpoint and login are public. Login accepts a JSON username and
password, and issues an HTTP-only session cookie. Swagger UI uses that cookie
for subsequent requests. Other API clients should use a cookie jar.

Sessions expire after 30 minutes. The server reloads the account and its role
on each authenticated request. Logout destroys the server-side session and
clears the cookie. Sessions are held in memory for local use and expire on
restart. Set `SESSION_SECRET` to a random value of at least 32 characters to
configure the signing secret. Local development generates one at startup by
default. `NODE_ENV=production` requires a configured secret and HTTPS cookies.

### Add a test account

The local user DAO reads `server/dao/storage/users.json`, which is ignored by
Git. From `server/`, create the directory with `mkdir -p dao/storage` and
generate a salted hash by pasting a local password at the shell prompt:

```sh
read -rs EXAM_PASSWORD
printf '%s' "$EXAM_PASSWORD" | node -e 'const fs = require("node:fs"); require("./lib/password").hashPassword(fs.readFileSync(0, "utf8")).then(console.log)'
unset EXAM_PASSWORD
```

Save this array in `dao/storage/users.json` with the generated hash. Choose
the role and test identities from the actual assignment.

```json
[
  {
    "id": "local-user-1",
    "username": "local-user",
    "displayName": "Local User",
    "role": "replace-with-assignment-role",
    "passwordHash": "replace-with-generated-hash"
  }
]
```

Use **Try it out** on `POST /auth/login` in Swagger UI, then call `GET /auth/me`.
If the assignment requires a database, move user provisioning into its setup
and replace the local DAO's `findByUsername` and `findById` methods.

## Add a resource

- Mount the resource router in `server/app.js`.
- Register each route in `server/controller/<resource>.js`, as shown in
  `server/controller/health.js`.
- Put each handler in its own file under `server/abl/<resource>/`. Use the shared
  Zod validation helper in `server/validation/schemas.js`.
- Add DAO modules under `server/dao/` when the assignment calls for persistence.
- Call `requireRoles(req.user)` for authenticated access or pass the allowed
  roles as additional arguments. For private records, call
  `requireOwner(req.user, record?.ownerId)` so missing and foreign records both
  return `404`. Use the assignment to decide whether any role has broader access.
- Describe new routes and their inputs and responses in `server/docs/openapi.js`.

The API uses `{ "error": { "code": "...", "message": "..." } }` for errors.
Validation errors also include `details`. The access helpers return `401` for
missing authentication and `403` for a disallowed role.

From `server/`, run `npm test`, `npm run lint`, and `npm run format:check`.

Codex assisted with the starter layout, authentication, authorization helpers,
Zod validation, Swagger UI, and tests.
Update this disclosure to reflect actual AI use for the assignment.
