# Scenarios and verification

`npm test` runs only offline unit tests; dependencies are fake DAOs, with no
listening server, network or database. `npm run test:integration` is a separate,
explicit real-database walkthrough.

| Scenario | Expected | Coverage |
| --- | --- | --- |
| Editor creates one loan | Authenticated owner forwarded; DAO result returned | Unit + integration |
| Unknown/server fields, blank name, invalid ID, bad lengths/types/bounds | Consistent 400 validation error | Unit + integration |
| Empty PATCH | 400 invalidInput | Unit + integration |
| Unauthenticated protected operation | 401, no persistence call | Unit + integration |
| Viewer/admin attempts borrowing; editor manages item | 403, no persistence call | Unit + integration |
| Editor reads/returns foreign or missing loan; reads foreign audit | Same 404 response; no audit read | Unit + integration |
| Admin reads another user's loan; viewer reads own audit | Allowed | Unit; roles also exercised through integration |
| Owner returns loan; repeats return | Returned result then 409 | Unit + integration |
| Password hashing and login | Salted hashes, valid/invalid/missing account, no hash leak | Unit + integration |
| Four seeded identities | Expected role from server-side user | Integration |
| Ten concurrent borrows for total=2 | Exactly two 201 and eight 409; availability=0 | Integration |
| total lowered under active count | 409; allowed after return | Integration |
| Two simultaneous returns | Exactly one 200 and one 409 | Integration |
| Audit after create and return | Ordered loan.created / loan.returned events | Integration |
| Logout and reuse old cookie | 204 then 401 | Integration |

## Reproduce the API walkthrough

Follow the clean-clone configuration in README, then:

```sh
docker compose up -d --wait
npm run setup
npm run setup
npm test
npm run test:integration
```

The walkthrough uses HTTP against its own application process with the real
PostgreSQL and MongoDB defined by `.env`; it leaves its new fixture item and
loans available for inspection. The server stops automatically. Database volumes
remain. Port 8890 must be free, or set `INTEGRATION_PORT` to a free port.

Audit delivery failure simulation is not part of this test suite. Its policy is
documented in architecture.md. The tests cover the requested behavior but are
not a claim of exhaustive production security or stress testing.

## Recorded verification

Executed locally on 2026-12-08 with Node.js 26.8.1 and Docker Compose using
PostgreSQL 17 and MongoDB 8:

- `npm test`: 7 tests passed, 0 failed; no network or databases used.
- `npm run setup` executed twice successfully against the same database volumes.
- `npm run test:integration`: passed the real API flow, including all four
  identities, validation, ownership, 10 concurrent borrows producing exactly
  2 creations and 8 conflicts, concurrent return statuses 200/409, stock updates,
  ordered Mongo audit events and logout invalidation.
- The retained integration fixture item ID was
  `dfadd78d-a934-4a6e-a5ee-9dadb49a7914` (local data, not part of repository seeds).

These are local execution results, not a CI run. Rerunning the script creates a
new fixture ID. Node 22 is the declared minimum; this run used Node 26.
