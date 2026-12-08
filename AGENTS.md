# Working on the Express backend

Use the sibling project `../realizace-frontendu-JerrySvarc/server` as the layout
reference. Keep backend code and its npm package inside `server/`.

- `server/app.js` configures Express, mounts routers, and starts the server.
- `server/controller/<resource>.js` registers handlers on an Express router.
  Use `wrap` for async handlers in Express 4.
- `server/abl/<resource>/<operation>Abl.js` contains one Express handler per
  operation. The handler reads the request, validates input, applies the
  assignment rules, calls a DAO when needed, and sends the response.
- `server/dao/` is where persistence belongs when the assignment calls for it.

Follow the status route from `server/app.js` through
`server/controller/health.js` to `server/abl/health/getAbl.js` for a small example.

The auth router provides login, identity lookup, and logout with server-side
sessions. Use `server/middleware/auth.js` for role and ownership checks. Choose
roles and policies from the assigned brief. The local user DAO can be replaced
with the assignment's persistence layer.

Use shared Zod schemas in `server/validation/schemas.js` and update
`server/docs/openapi.js` when routes change. Leave a blank line between tests
and between distinct phases of longer tests.

From `server/`, run `npm test`, `npm run lint`, and `npm run format:check`.

When adapting the starter, check the assigned brief for database setup and
seed data, indexes, concurrency rules, audit behavior, and required submission
docs. Include the real-database API walkthrough if the brief calls for one.
