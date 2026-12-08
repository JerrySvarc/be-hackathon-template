const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { connect } = require('../db/connections');
const { hashPassword } = require('../lib/password');
const ids = {
  alice: '00000000-0000-4000-8000-000000000001',
  bob: '00000000-0000-4000-8000-000000000002',
  viewer: '00000000-0000-4000-8000-000000000003',
  admin: '00000000-0000-4000-8000-000000000004',
  item: '00000000-0000-4000-8000-000000000010',
  loan: '00000000-0000-4000-8000-000000000020',
  audit: '00000000-0000-4000-8000-000000000030',
};
async function main() {
  const db = await connect();
  try {
    await db.pool.query(await readFile(path.join(__dirname, '../db/schema.sql'), 'utf8'));
    await db.audits.createIndex({ loanId: 1, at: 1, id: 1 }, { name: 'loan_chronology' });
    for (const username of ['alice', 'bob', 'viewer', 'admin']) {
      await db.pool.query(`INSERT INTO users(id,username,display_name,role,password_hash) VALUES($1,$2,$2,$3,$4)
        ON CONFLICT (username) DO NOTHING`, [ids[username], username,
        ['viewer', 'admin'].includes(username) ? username : 'editor', await hashPassword('demo-pass')]);
    }
    // Seed all entities in one SQL transaction; repeated setup preserves existing data.
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("INSERT INTO items(id,name,description,total) VALUES($1,'Camera','Demo equipment',3) ON CONFLICT DO NOTHING", [ids.item]);
      await client.query('SELECT id FROM items WHERE id=$1 FOR UPDATE', [ids.item]);
      await client.query(`INSERT INTO loans(id,item_id,owner_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, [ids.loan, ids.item, ids.viewer]);
      await client.query(`INSERT INTO audit_outbox(id,loan_id,actor_id,action) VALUES($1,$2,$3,'loan.created') ON CONFLICT DO NOTHING`, [ids.audit, ids.loan, ids.viewer]);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
    const { createAuditDao } = require('../dao/audit-dao');
    await createAuditDao(db.pool, db.audits).flush();
    console.log('Setup complete. alice / bob / viewer / admin: demo-pass');
  } finally { await db.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
