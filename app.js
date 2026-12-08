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
  const app = createApp({ users, auth: createAuthAbl(users), catalog: createCatalogAbl(createCatalogDao(db.pool), audit),
    sessionSecret: process.env.SESSION_SECRET,
    health: async () => { await db.pool.query('SELECT 1'); await db.mongo.db().command({ ping: 1 }); },
  });
  let busy = false;
  async function deliverAudit() {
    if (busy) return;
    busy = true;
    try { await audit.flush(); } catch (error) { console.error('Audit delivery will retry:', error.message); }
    finally { busy = false; }
  }
  const timer = setInterval(deliverAudit, 1000);
  timer.unref();
  const server = app.listen(Number(process.env.PORT || 8889), () => console.log(`API listening on port ${process.env.PORT || 8889}`));
  await deliverAudit();
  let closing = false;
  async function shutdown() {
    if (closing) return;
    closing = true;
    clearInterval(timer);
    server.close(async () => { await db.close(); });
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
main().catch((error) => { console.error(error); process.exit(1); });
