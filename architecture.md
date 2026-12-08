# Architecture and data decisions

The application is a local Node.js/JavaScript REST API. Express handles HTTP;
AJV validates strict JSON schemas. Controllers translate requests/responses,
ABL functions enforce use cases and access policy, and DAOs own storage queries
and atomic transactions. Dependency-injected DAOs allow offline ABL tests. Node
scrypt hashes passwords; express-session stores local sessions in memory.

## Data placement and references

| Storage | Entity | Reason and relationships |
| --- | --- | --- |
| PostgreSQL | User | Unique username, salted passwordHash, displayName, constrained role |
| PostgreSQL | Item | Validated name, description, total; serialization point for stock changes |
| PostgreSQL | Loan | Foreign keys to Item/User, active/returned status, server timestamp |
| PostgreSQL | Audit outbox | Durable pending event tied to Loan/User; transactionally captures a mutation |
| MongoDB | AuditEvent | Read-oriented event documents: id, loanId, actorId, action, at |

Users use local authentication, so IdP provider/subject fields are unnecessary.
API-facing camelCase names map to snake_case SQL columns inside DAOs. SQL primary
keys are server-generated UUIDs; setup uses fixed UUIDs for repeatability. SQL
foreign keys prohibit dangling relational references. Application-controlled
outbox delivery creates Mongo links only from committed Loan/User records;
there are no API deletions. MongoDB cannot enforce a SQL foreign key.

## Atomic invariants

Every create-loan, return-loan and item-update transaction obtains
`SELECT ... FROM items WHERE id=$1 FOR UPDATE` before changing stock-related
state. Under PostgreSQL READ COMMITTED, a later count query sees the previous
lock holder's committed loans. The item lock serializes all modifications for
that item; different items remain independent. Create checks active count < total
before inserting one loan. Update checks new total >= active count. Return uses
a conditional `UPDATE ... WHERE status='active'` after taking the same lock;
only one concurrent return succeeds. Errors roll back the whole transaction.
The protocol must be maintained for every new write path; database credentials
are trusted and direct SQL writes are outside this application guarantee.

## Audit and failure policy

Loan creation and return append `loan.created` / `loan.returned` events to the
SQL outbox within the domain transaction. SQL generates event time; the authenticated
actor is supplied by ABL. Outbox failure rolls back the loan mutation. A single
worker processes up to 100 pending events per second, upserts Mongo by the event
UUID (`_id`), then marks SQL delivery. If Mongo fails, the mutation remains committed,
the pending row survives restart, and delivery retries. A crash after Mongo write
but before marking delivery is safe because the same `_id` is reused. Events
contain no credentials or tokens. Audit reads validate loan visibility in SQL
before reading Mongo and order by at/id ascending. Mongo failures during reads
return the normal generic error; pending delivery can cause temporarily missing
events. This provides eventual consistency, not a distributed transaction.

## Indexes and their costs

PostgreSQL primary keys support lookup and row locks; unique username supports
login. `(owner_id, created_at, id)` supports own-loan listing in order;
`(item_id, created_at, id)` supports manager listings. A partial `(item_id)` index
where status=active supports the stock count and excludes historical returned
loans. Its benefit grows with loan history; inserting an active loan adds an
index entry and returning removes it, increasing write work and disk usage.
The pending outbox partial `(at,id)` index keeps worker scans small; marking a
row delivered removes its entry. Mongo's `(loanId,at,id)` index supports filtering
and ordered audit reads without sorting all documents. Each audit insertion
updates that index and Mongo's unique `_id` index, increasing write/storage cost.
Execution-plan comparison is optional and is not included.

## Access and boundaries

Public catalog/health/login/contract expose no personal loan data. Every protected
operation checks the current database user; the role is never accepted from the
client. Editors mutate their own loans, viewers read their own, and admins manage
items and inspect loans/audit. Ownership is checked before audit reads; missing
and foreign private records share a 404 response. Strict schemas reject role,
owner, ID, timestamps and status in client mutations. Session regeneration,
fixed 30-minute expiry and logout are documented in README. In-memory sessions
and unpaginated reads deliberately target a single local exam process.
