const { Pool } = require('pg');
const { MongoClient } = require('mongodb');

async function transaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function connect() {
  if (!process.env.DATABASE_URL || !process.env.MONGODB_URL || !process.env.MONGODB_DB) {
    throw new Error('DATABASE_URL, MONGODB_URL and MONGODB_DB are required');
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const mongo = new MongoClient(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 5000 });
  try {
    await pool.query('SELECT 1');
    await mongo.connect();
  } catch (error) {
    await Promise.allSettled([pool.end(), mongo.close()]);
    throw error;
  }
  return {
    pool,
    mongo,
    audits: mongo.db(process.env.MONGODB_DB).collection('auditEvents'),
    close: () => Promise.all([pool.end(), mongo.close()]),
  };
}
module.exports = { connect, transaction };
