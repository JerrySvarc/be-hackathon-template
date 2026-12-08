// Explicit opt-in integration check. npm test remains entirely offline.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { once } = require('node:events');
const path = require('node:path');
const port = process.env.INTEGRATION_PORT || '8890';
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['app.js'], {
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, PORT: port },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let logs = '';
child.stdout.on('data', (data) => {
  logs += data;
});
child.stderr.on('data', (data) => {
  logs += data;
});
const exited = once(child, 'exit');
async function request(method, url, body, cookie) {
  const response = await fetch(`${base}${url}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10000),
  });
  return {
    status: response.status,
    cookie: response.headers.get('set-cookie')?.split(';')[0],
    body: response.status === 204 ? undefined : await response.json(),
  };
}
async function expect(method, url, body, cookie, status) {
  const response = await request(method, url, body, cookie);
  assert.equal(response.status, status, `${method} ${url}: ${JSON.stringify(response.body)}`);
  return response;
}
async function main() {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error(`Server exited: ${logs}`);
    try {
      if ((await request('GET', '/health')).status === 200) {
        ready = true;
        break;
      }
    } catch {
      /* wait for startup */
    }
    await delay(100);
  }
  assert.ok(ready, `Server failed to start: ${logs}`);
  await expect('GET', '/auth/me', undefined, undefined, 401);
  await expect('POST', '/auth/login', { username: 'alice', password: 'wrong' }, undefined, 401);
  const cookies = {};
  for (const username of ['alice', 'bob', 'viewer', 'admin']) {
    const login = await expect(
      'POST',
      '/auth/login',
      { username, password: 'demo-pass' },
      undefined,
      200,
    );
    cookies[username] = login.cookie;
    assert.ok(login.cookie);
    assert.equal(login.body.passwordHash, undefined);
    const identity = await expect('GET', '/auth/me', undefined, login.cookie, 200);
    assert.equal(identity.body.username, username);
    assert.equal(identity.body.role, ['viewer', 'admin'].includes(username) ? username : 'editor');
  }
  const item = (
    await expect(
      'POST',
      '/items',
      { name: `Integration ${Date.now()}`, total: 2 },
      cookies.admin,
      201,
    )
  ).body;
  await expect('POST', '/items', { name: 'Forbidden', total: 1 }, cookies.alice, 403);
  await expect('PATCH', `/items/${item.id}`, {}, cookies.admin, 400);
  await expect('POST', '/items', { name: '   ', total: 1 }, cookies.admin, 400);
  await expect('POST', '/loans', { itemId: item.id, ownerId: item.id }, cookies.alice, 400);
  await expect('POST', '/loans', { itemId: item.id }, cookies.viewer, 403);
  await expect('GET', '/items?unexpected=x', undefined, undefined, 400);
  await expect('GET', '/items/not-a-uuid', undefined, undefined, 400);
  const attempts = await Promise.all(
    Array.from({ length: 10 }, () => request('POST', '/loans', { itemId: item.id }, cookies.alice)),
  );
  const successful = attempts.filter((response) => response.status === 201);
  assert.equal(successful.length, 2, 'Exactly total loans must succeed under concurrency');
  assert.equal(attempts.filter((response) => response.status === 409).length, 8);
  assert.equal(
    (await expect('GET', `/items/${item.id}`, undefined, undefined, 200)).body.available,
    0,
  );
  await expect('PATCH', `/items/${item.id}`, { total: 1 }, cookies.admin, 409);
  const loan = successful[0].body;
  const foreign = await expect('GET', `/loans/${loan.id}`, undefined, cookies.bob, 404);
  const missing = await expect(
    'GET',
    '/loans/ffffffff-ffff-4fff-8fff-ffffffffffff',
    undefined,
    cookies.bob,
    404,
  );
  assert.deepEqual(foreign.body, missing.body);
  await expect('GET', `/loans/${loan.id}/audit`, undefined, cookies.bob, 404);
  assert.equal(
    (await expect('GET', `/items/${item.id}/loans`, undefined, cookies.admin, 200)).body.length,
    2,
  );
  const returns = await Promise.all(
    [1, 2].map(() => request('POST', `/loans/${loan.id}/return`, {}, cookies.alice)),
  );
  assert.deepEqual(returns.map((response) => response.status).sort(), [200, 409]);
  assert.equal(
    (await expect('GET', `/items/${item.id}`, undefined, undefined, 200)).body.available,
    1,
  );
  await expect('PATCH', `/items/${item.id}`, { total: 1 }, cookies.admin, 200);
  let audit;
  for (let attempt = 0; attempt < 50; attempt++) {
    audit = await expect('GET', `/loans/${loan.id}/audit`, undefined, cookies.alice, 200);
    if (audit.body.length === 2) break;
    await delay(200);
  }
  assert.deepEqual(
    audit.body.map((event) => event.action),
    ['loan.created', 'loan.returned'],
  );
  assert.ok(audit.body.every((event) => !('passwordHash' in event) && !('token' in event)));
  await expect('POST', '/auth/logout', {}, cookies.alice, 204);
  await expect('GET', '/auth/me', undefined, cookies.alice, 401);
  const contract = await expect('GET', '/openapi.json', undefined, undefined, 200);
  assert.equal(contract.body.openapi, '3.0.3');
  console.log(
    'PASS: real PostgreSQL + MongoDB API flow; four identities; validation; ownership; 10 concurrent borrows -> 2 created, 8 conflicts; concurrent returns -> 200/409; stock update; ordered audit; logout.',
  );
  console.log(`Created fixture item ${item.id}; fixtures are retained for inspection.`);
}
main()
  .catch((error) => {
    console.error(error);
    console.error(logs);
    process.exitCode = 1;
  })
  .finally(async () => {
    child.kill('SIGTERM');
    await exited;
  });
