const { randomUUID } = require('node:crypto');
const { transaction } = require('../db/connections');
const { notFound, conflict } = require('../lib/errors');
const loanColumns =
  'id, item_id AS "itemId", owner_id AS "ownerId", status, created_at AS "createdAt"';
const itemSelect = `SELECT i.id, i.name, i.description, i.total,
  (i.total - (SELECT count(*)::int FROM loans l WHERE l.item_id=i.id AND l.status='active')) AS available
  FROM items i`;

function createCatalogDao(pool) {
  async function lockItem(client, id) {
    const item = (await client.query('SELECT * FROM items WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (!item) throw notFound();
    return item;
  }
  async function countActive(client, id) {
    return (
      await client.query(
        "SELECT count(*)::int AS n FROM loans WHERE item_id=$1 AND status='active'",
        [id],
      )
    ).rows[0].n;
  }
  async function enqueue(client, loanId, actorId, action) {
    await client.query('INSERT INTO audit_outbox(id,loan_id,actor_id,action) VALUES($1,$2,$3,$4)', [
      randomUUID(),
      loanId,
      actorId,
      action,
    ]);
  }
  return {
    listItems: async () => (await pool.query(`${itemSelect} ORDER BY i.name,i.id`)).rows,
    getItem: async (id) => (await pool.query(`${itemSelect} WHERE i.id=$1`, [id])).rows[0],
    async createItem({ name, description = '', total }) {
      return (
        await pool.query(
          'INSERT INTO items(id,name,description,total) VALUES($1,$2,$3,$4) RETURNING *',
          [randomUUID(), name, description, total],
        )
      ).rows[0];
    },
    updateItem: (id, changes) =>
      transaction(pool, async (client) => {
        const current = await lockItem(client, id);
        const updated = { ...current, ...changes };
        const active = await countActive(client, id);
        if (updated.total < active) throw conflict('Total cannot be lower than active loans');
        const result = (
          await client.query(
            'UPDATE items SET name=$2,description=$3,total=$4 WHERE id=$1 RETURNING *',
            [id, updated.name, updated.description, updated.total],
          )
        ).rows[0];
        return { ...result, available: result.total - active };
      }),
    createLoan: (itemId, ownerId) =>
      transaction(pool, async (client) => {
        // All stock mutations lock this same row, then read a fresh count at READ COMMITTED.
        const item = await lockItem(client, itemId);
        if ((await countActive(client, itemId)) >= item.total)
          throw conflict('No pieces available');
        const loan = (
          await client.query(
            `INSERT INTO loans(id,item_id,owner_id) VALUES($1,$2,$3) RETURNING ${loanColumns}`,
            [randomUUID(), itemId, ownerId],
          )
        ).rows[0];
        await enqueue(client, loan.id, ownerId, 'loan.created');
        return loan;
      }),
    getLoan: async (id) =>
      (await pool.query(`SELECT ${loanColumns} FROM loans WHERE id=$1`, [id])).rows[0],
    listOwnLoans: async (ownerId) =>
      (
        await pool.query(
          `SELECT ${loanColumns} FROM loans WHERE owner_id=$1 ORDER BY created_at,id`,
          [ownerId],
        )
      ).rows,
    listItemLoans: async (itemId) =>
      (
        await pool.query(
          `SELECT ${loanColumns} FROM loans WHERE item_id=$1 ORDER BY created_at,id`,
          [itemId],
        )
      ).rows,
    returnLoan: (id, ownerId) =>
      transaction(pool, async (client) => {
        const loan = (
          await client.query('SELECT * FROM loans WHERE id=$1 AND owner_id=$2', [id, ownerId])
        ).rows[0];
        if (!loan) throw notFound();
        await lockItem(client, loan.item_id);
        const returned = (
          await client.query(
            `UPDATE loans SET status='returned'
        WHERE id=$1 AND owner_id=$2 AND status='active' RETURNING ${loanColumns}`,
            [id, ownerId],
          )
        ).rows[0];
        if (!returned) throw conflict('Loan already returned');
        await enqueue(client, id, ownerId, 'loan.returned');
        return returned;
      }),
  };
}
module.exports = { createCatalogDao };
