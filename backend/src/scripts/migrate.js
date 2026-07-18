/**
 * Migration runner — executes all SQL files in /migrations in order.
 * Works with PostgreSQL when DATABASE_URL is set or SQLite dev mode otherwise.
 * Run: node src/scripts/migrate.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const fs = require('fs');
const path = require('path');
const { query } = require('../config/database');

async function migrate() {
  const migrationsDir = path.join(__dirname, '../../migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  console.log(`🔧 Running ${files.length} migration(s)...\n`);
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log(`  → ${file}`);

    if (process.env.DATABASE_URL) {
      const { Pool } = require('pg');
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      try {
        const client = await pool.connect();
        await client.query(sql);
        client.release();
      } finally {
        await pool.end();
      }
    } else {
      await query(sql);
    }

    console.log(`  ✓ ${file}`);
  }
  console.log('\n✅ All migrations complete!\n');
}

migrate().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
