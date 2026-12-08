function createAuditDao(pool, collection) {
  return {
    async flush() {
      const { rows } =
        await pool.query(`SELECT id, loan_id AS "loanId", actor_id AS "actorId", action, at
        FROM audit_outbox WHERE delivered_at IS NULL ORDER BY at,id LIMIT 100`);
      for (const event of rows) {
        // A crash between Mongo and SQL is safe: retry reuses Mongo's unique _id.
        await collection.updateOne({ _id: event.id }, { $setOnInsert: event }, { upsert: true });
        await pool.query('UPDATE audit_outbox SET delivered_at=now() WHERE id=$1', [event.id]);
      }
    },
    list: (loanId) =>
      collection
        .find({ loanId }, { projection: { _id: 0 } })
        .sort({ at: 1, id: 1 })
        .toArray(),
  };
}
module.exports = { createAuditDao };
