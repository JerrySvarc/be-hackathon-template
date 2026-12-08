# Architecture

Express controllers handle HTTP, the ABL handles validation and access rules, and DAOs handle storage. The ABL receives its DAOs as dependencies so it can be tested offline.

PostgreSQL stores users, items, loans and the audit outbox. Foreign keys enforce loan references. MongoDB stores delivered audit events, indexed by loan ID and event order.

## Access

Catalog reads are public. Signed session cookies identify a server-side session with a fixed 30-minute lifetime. The server regenerates the session at login, reloads the user and role on each request, and destroys the session on logout. The in-memory store is for a single local process.

Users list their own loans. Owners and admins can read a loan and its audit. Editors can borrow and return their own loans. Admins manage items and list their loans. Private records outside the caller's access return the same 404 as missing records.

## Stock and audit

Borrowing, returning and changing an item's total lock the same item row in a PostgreSQL READ COMMITTED transaction. The active-loan count is read after the lock is acquired. Returns update only active loans, so only one concurrent return succeeds.

Borrowing and returning write the audit event to the SQL outbox in the same transaction. The worker upserts events into MongoDB by event ID before marking them delivered in SQL. Failed delivery is retried and audit reads may briefly lag.
