function createUserDao(pool) {
  const publicColumns = 'id, username, display_name AS "displayName", role';
  return {
    async get(id) {
      return (await pool.query(`SELECT ${publicColumns} FROM users WHERE id=$1`, [id])).rows[0];
    },
    async findForLogin(username) {
      return (
        await pool.query(
          `SELECT ${publicColumns}, password_hash AS "passwordHash" FROM users WHERE username=$1`,
          [username],
        )
      ).rows[0];
    },
  };
}
module.exports = { createUserDao };
