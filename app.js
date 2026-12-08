const { connect } = require('./db/connections');
const { createUserDao } = require('./dao/user-dao');
const { createCatalogDao } = require('./dao/catalog-dao');
const { createAuditDao } = require('./dao/audit-dao');
const { createAuthAbl } = require('./abl/auth-abl');
const { createCatalogAbl } = require('./abl/catalog-abl');
const { createApp } = require('./create-app');

async function main() {
  const db = await connect();
  const users = createUserDao(db.pool);
  const audit = createAuditDao(db.pool, db.audits);
  const app = createApp({
    users,
    auth: createAuthAbl(users),
    catalog: createCatalogAbl(createCatalogDao(db.pool), audit),
    sessionSecret: process.env.SESSION_SECRET,
    health: async () => {
      await db.pool.query('SELECT 1');
      await db.mongo.db().command({ ping: 1 });
    },
  });
  const port = Number(process.env.PORT || 8889);
  const server = app.listen(port, () => console.log(`API listening on port ${port}`));
  const stopAudit = startAuditDelivery(audit);

  let closing = false;
  function shutdown() {
    if (closing) return;
    closing = true;
    const stopServer = new Promise((resolve) => server.close(resolve));
    Promise.all([stopServer, stopAudit()])
      .then(() => db.close())
      .catch(fail);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

function startAuditDelivery(audit) {
  let pending;
  function deliver() {
    if (pending) return;
    pending = audit
      .flush()
      .catch((error) => console.error('Audit delivery will retry:', error.message))
      .finally(() => {
        pending = undefined;
      });
  }

  const timer = setInterval(deliver, 1000);
  timer.unref();
  deliver();

  return function stop() {
    clearInterval(timer);
    return pending;
  };
}

function fail(error) {
  console.error(error);
  process.exit(1);
}

main().catch(fail);
