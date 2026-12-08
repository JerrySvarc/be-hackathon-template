# Test scenarios

`npm test` runs offline and covers schema validation, roles, ownership, loan returns and password handling.

Run `npm run test:integration` after database setup. It starts its own server on port 8890 (override with `INTEGRATION_PORT`) and checks:

- Login, role permissions, invalid input, private records and logout.
- Ten concurrent borrows for two pieces produce two successes and eight conflicts.
- Two concurrent returns produce one success and one conflict. Stock can only be lowered once the active count permits it.
- Create and return events appear in MongoDB in order.

The walkthrough leaves its fixture item and loans in the local database.
