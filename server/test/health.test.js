const assert = require('node:assert/strict');
const { test } = require('node:test');

const getAbl = require('../abl/health/getAbl');

test('health returns ok', () => {
  let response;
  const res = {
    json(body) {
      response = body;
    },
  };

  getAbl({ query: {} }, res);

  assert.deepEqual(response, { status: 'ok' });
});

test('health rejects unsupported query parameters', () => {
  const res = { json: () => assert.fail('invalid input should not return success') };

  assert.throws(() => getAbl({ query: { extra: 'value' } }, res), {
    status: 400,
    code: 'invalidInput',
  });
});
