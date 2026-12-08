const assert = require('node:assert/strict');
const { test } = require('node:test');

const loginAbl = require('../abl/auth/loginAbl');
const { hashPassword } = require('../lib/password');
const { loadUser, requireOwner, requireRoles } = require('../middleware/auth');
const { age } = require('../middleware/session');

const account = { id: 'user-1', username: 'test-user', displayName: 'Test User', role: 'example' };

test('login regenerates and saves the session and returns only the public identity', async () => {
  const password = 'test-password';
  const passwordHash = await hashPassword(password);
  const login = loginAbl({ findByUsername: async () => ({ ...account, passwordHash }) });
  const req = { query: {}, body: { username: account.username, password }, is: () => true };
  req.session = {
    regenerate(done) {
      req.session = {
        save(callback) {
          assert.equal(this.userId, account.id);
          assert.ok(this.authenticatedAt);
          callback();
        },
      };
      done();
    },
  };
  let response;

  await login(req, { json: (body) => (response = body) });

  assert.deepEqual(response, account);
});

test('invalid input and unknown accounts produce different error codes', async () => {
  const login = loginAbl({ findByUsername: async () => undefined });
  const noResponse = { json: () => assert.fail('invalid credentials should fail') };
  const body = { username: 'unknown', password: 'test-password' };

  await assert.rejects(
    () => login({ query: {}, is: () => true, body: { ...body, role: 'admin' } }, noResponse),
    { status: 400, code: 'invalidInput' },
  );
  await assert.rejects(() => login({ query: {}, is: () => true, body }, noResponse), {
    status: 401,
    code: 'invalidCredentials',
  });
});

test('the session loader reads the current role and drops expired sessions', async () => {
  const updated = { ...account, role: 'updated', passwordHash: 'private' };
  const load = loadUser({ findById: async () => updated });
  const req = {
    session: {
      userId: account.id,
      authenticatedAt: Date.now(),
    },
  };
  const expired = {
    session: {
      userId: account.id,
      authenticatedAt: Date.now() - age,
      regenerate(done) {
        expired.session = {};
        done();
      },
    },
  };

  await load(req, {}, () => {});
  assert.deepEqual(req.user, { ...account, role: 'updated' });

  await load(expired, {}, () => {});
  assert.deepEqual(expired.session, {});
  assert.equal(expired.user, undefined);
});

test('role and ownership checks distinguish access failures without exposing private records', () => {
  assert.throws(() => requireRoles(undefined, 'example'), { status: 401 });
  assert.throws(() => requireRoles(account, 'other'), { status: 403 });
  assert.doesNotThrow(() => requireRoles(account, 'other', 'example'));

  assert.doesNotThrow(() => requireOwner(account, account.id));
  assert.throws(() => requireOwner(account, 'another-user'), {
    status: 404,
    code: 'notFound',
    message: 'Record not found',
  });
  assert.throws(() => requireOwner(account, undefined), {
    status: 404,
    code: 'notFound',
    message: 'Record not found',
  });
});
