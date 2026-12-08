const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCatalogAbl } = require('../abl/catalog-abl');
const { createAuthAbl } = require('../abl/auth-abl');
const { validate } = require('../validation/schemas');
const { hashPassword, verifyPassword } = require('../lib/password');
const id = '00000000-0000-4000-8000-000000000001';
const editor = { id, role: 'editor' };
const loan = { id, ownerId: id, itemId: id, status: 'active' };
const rejects = (action, status, code) =>
  assert.rejects(
    async () => action(),
    (error) => error.status === status && error.code === code,
  );

test('create uses authenticated owner and returns DAO result', async () => {
  const abl = createCatalogAbl({
    createLoan: async (itemId, ownerId) => {
      assert.equal(itemId, id);
      assert.equal(ownerId, editor.id);
      return loan;
    },
  });
  assert.deepEqual(await abl.createLoan(editor, { itemId: id }), loan);
});
test('missing login and forbidden roles never call DAO', async () => {
  const abl = createCatalogAbl({});
  await rejects(() => abl.createLoan(undefined, { itemId: id }), 401, 'unauthenticated');
  for (const role of ['viewer', 'admin'])
    await rejects(() => abl.createLoan({ id, role }, { itemId: id }), 403, 'forbidden');
  await rejects(() => abl.createItem(editor, {}), 403, 'forbidden');
});
test('foreign and nonexistent private loans have identical errors, including audit', async () => {
  for (const result of [undefined, { ...loan, ownerId: 'someone-else' }]) {
    const abl = createCatalogAbl(
      { getLoan: async () => result },
      { list: () => assert.fail('must not read audit') },
    );
    await rejects(() => abl.getLoan(editor, id), 404, 'notFound');
    await rejects(() => abl.returnLoan(editor, id, {}), 404, 'notFound');
    await rejects(() => abl.listAudit(editor, id), 404, 'notFound');
  }
});
test('admin reads any loan; viewer reads own loan and audit', async () => {
  const abl = createCatalogAbl({ getLoan: async () => loan }, { list: async () => ['event'] });
  assert.deepEqual(await abl.getLoan({ id: 'other', role: 'admin' }, id), loan);
  assert.deepEqual(await abl.listAudit({ id, role: 'viewer' }, id), ['event']);
});
test('owner can return and domain conflicts propagate', async () => {
  const { conflict } = require('../lib/errors');
  let count = 0;
  const abl = createCatalogAbl({
    getLoan: async () => loan,
    returnLoan: async (loanId, ownerId) => {
      assert.equal(loanId, id);
      assert.equal(ownerId, id);
      if (count++) throw conflict('Loan already returned');
      return { ...loan, status: 'returned' };
    },
  });
  await rejects(() => abl.returnLoan(editor, id, { status: 'returned' }), 400, 'invalidInput');
  assert.equal((await abl.returnLoan(editor, id, {})).status, 'returned');
  await rejects(() => abl.returnLoan(editor, id, {}), 409, 'conflict');
});
test('schemas reject unknown/server fields, blank names, empty patches, invalid IDs and bounds', () => {
  const cases = [
    ['createLoan', { itemId: id, ownerId: id }],
    ['createLoan', { itemId: id, role: 'admin' }],
    ['createLoan', { itemId: 'bad' }],
    ['id', { id: 'bad' }],
    ['createItem', { name: ' \t\n', total: 1 }],
    ['createItem', { name: 'x', total: 0 }],
    ['createItem', { name: 'x', total: 101 }],
    ['createItem', { name: 'x', total: 1.5 }],
    ['createItem', { name: 'x', total: '1' }],
    ['createItem', { name: 'x'.repeat(121), total: 1 }],
    ['createItem', { name: 'x', description: 'x'.repeat(1001), total: 1 }],
    ['updateItem', {}],
    ['updateItem', { id }],
    ['empty', { unexpected: true }],
    ['login', { username: 'alice', password: 'demo-pass', role: 'admin' }],
  ];
  for (const [schema, input] of cases)
    assert.throws(
      () => validate(schema, input),
      (e) => e.status === 400 && e.code === 'invalidInput' && Array.isArray(e.details),
    );
  validate('createItem', { name: '📷'.repeat(120), total: 1 });
  validate('updateItem', { description: '' });
});
test('passwords are salted and login never exposes hash', async () => {
  const hash = await hashPassword('demo-pass');
  assert.notEqual(hash, await hashPassword('demo-pass'));
  assert.equal(await verifyPassword('demo-pass', hash), true);
  assert.equal(await verifyPassword('wrong', hash), false);
  const auth = createAuthAbl({
    findForLogin: async (name) =>
      name === 'alice' ? { ...editor, username: name, passwordHash: hash } : undefined,
  });
  assert.equal(
    (await auth.login({ username: 'alice', password: 'demo-pass' })).passwordHash,
    undefined,
  );
  await rejects(
    () => auth.login({ username: 'alice', password: 'wrong' }),
    401,
    'invalidCredentials',
  );
  await rejects(
    () => auth.login({ username: 'missing', password: 'wrong' }),
    401,
    'invalidCredentials',
  );
});
