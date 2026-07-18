/**
 * Database abstraction layer.
 * - Uses PostgreSQL (pg) when DATABASE_URL is set and connection succeeds
 * - Automatically falls back to SQLite (better-sqlite3) for local development
 */

let _db = null;

async function getDb() {
  if (_db) return _db;

  // ── Try PostgreSQL first ────────────────────────────────
  if (process.env.DATABASE_URL) {
    try {
      const { Pool } = require('pg');
      const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 3000,
      });
      // Test the connection
      await pool.query('SELECT 1');
      console.log('✅ Connected to PostgreSQL');
      pool.on('error', (err) => console.error('[PG] Pool error:', err.message));
      _db = {
        query:     (text, params) => pool.query(text, params),
        getClient: ()             => pool.connect(),
        pool,
      };
      return _db;
    } catch (err) {
      console.warn(`⚠️  PostgreSQL connection failed: ${err.message}`);
      console.warn('   Falling back to SQLite for development...');
    }
  } else {
    console.warn('⚠️  DATABASE_URL not set — using SQLite development database');
  }

  // ── Fallback to SQLite ─────────────────────────────────
  _db = require('./database.sqlite');
  console.log('✅ Connected to SQLite (dev mode) — data/civiclens_dev.sqlite');
  return _db;
}

// Lazy proxy — each call waits for the DB to initialise
const handler = {
  get(target, prop) {
    if (prop === 'then' || prop === 'catch') return undefined; // not a Promise
    return async (...args) => {
      const db = await getDb();
      return db[prop](...args);
    };
  },
};

const dbProxy = new Proxy({}, handler);

module.exports = {
  // Convenience wrappers that match the old pg interface
  query:     (...args) => dbProxy.query(...args),
  getClient: ()        => dbProxy.getClient(),
  get pool() { return _db?.pool; },
};
