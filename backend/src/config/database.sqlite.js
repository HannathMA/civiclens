/**
 * SQLite Development Database
 * Drop-in replacement for src/config/database.js when PostgreSQL is unavailable.
 * Provides the same query(text, params) interface but translates to SQLite.
 * PostGIS spatial functions are approximated using JS math.
 *
 * Activated automatically when DATABASE_URL is not set or connection fails.
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs   = require('fs');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'civiclens_dev.sqlite');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── Schema ─────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    phone TEXT UNIQUE NOT NULL,
    name TEXT,
    address TEXT,
    role TEXT NOT NULL DEFAULT 'citizen',
    authority_id TEXT,
    trust_score REAL NOT NULL DEFAULT 1.0,
    report_count INTEGER NOT NULL DEFAULT 0,
    verified_at TEXT,
    last_login_at TEXT,
    is_banned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS authorities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    jurisdiction_json TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    on_call_phone TEXT,
    min_lng REAL, max_lng REAL, min_lat REAL, max_lat REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    reporter_id TEXT,
    media_urls TEXT NOT NULL DEFAULT '[]',
    transcript TEXT,
    description TEXT,
    lat REAL, lng REAL,
    location_address TEXT,
    severity TEXT NOT NULL,
    category TEXT,
    ai_category TEXT,
    ai_confidence REAL,
    authority_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    trust_score REAL NOT NULL DEFAULT 1.0,
    is_merged INTEGER NOT NULL DEFAULT 0,
    parent_report_id TEXT,
    merged_count INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS report_merges (
    id TEXT PRIMARY KEY,
    parent_report_id TEXT NOT NULL,
    duplicate_report_id TEXT NOT NULL,
    similarity_score REAL,
    auto_merged INTEGER NOT NULL DEFAULT 1,
    merged_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS report_status_log (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL,
    status TEXT NOT NULL,
    updated_by TEXT,
    notes TEXT,
    timestamp TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS escalation_calls (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL,
    call_status TEXT,
    verified INTEGER,
    twilio_sid TEXT,
    audit_log TEXT NOT NULL DEFAULT '[]',
    timestamp TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS otp_sessions (
    id TEXT PRIMARY KEY,
    phone TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// ── Idempotent migrations (safe on existing DB) ─────────────
const MIGRATIONS = [
  `ALTER TABLE users ADD COLUMN address TEXT`,
  `ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0`,
];
MIGRATIONS.forEach(sql => {
  try { db.prepare(sql).run(); } catch (_) { /* column already exists — ignore */ }
});

try {
  db.prepare(`ALTER TABLE escalation_calls ADD COLUMN audit_log TEXT NOT NULL DEFAULT '[]'`).run();
} catch (_) {
  // column already exists — ignore
}

// ── PostGIS approximation helpers ──────────────────────────
function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 +
            Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function pointInBbox(lat, lng, a) {
  if (!a.min_lng) return true; // no bbox = global
  return lng >= a.min_lng && lng <= a.max_lng && lat >= a.min_lat && lat <= a.max_lat;
}

// ── pg-compatible query adapter ────────────────────────────
// Translates $1/$2 positional params to ? for SQLite
function pgToSqlite(text) {
  let i = 0;
  return text.replace(/\$\d+/g, () => { i++; return '?'; });
}

/**
 * pg-compatible query(text, params) → { rows: [...] }
 * Intercepts known PostGIS patterns with JS approximations.
 */
function query(text, params = []) {
  // ── Spatial: find authority by point ───────────────────
  if (text.includes('ST_Within') && text.includes('authorities')) {
    const [lng, lat] = params;
    const rows = db.prepare(`SELECT * FROM authorities`).all();
    const match = rows.find(a => pointInBbox(parseFloat(lat), parseFloat(lng), a));
    return Promise.resolve({ rows: match ? [match] : [] });
  }

  // ── Spatial: nearby reports ─────────────────────────────
  if (text.includes('ST_DWithin')) {
    const [lng, lat, excludeId, radius, hours] = params;
    const cutoff = new Date(Date.now() - parseFloat(hours) * 3600000).toISOString();
    const all = db.prepare(
      `SELECT r.*, a.name AS authority_name
       FROM reports r LEFT JOIN authorities a ON r.authority_id = a.id
       WHERE r.lat IS NOT NULL
         AND r.status NOT IN ('resolved','false_report')
         AND r.is_merged = 0
         AND (? IS NULL OR r.id != ?)
         AND r.created_at > ?`
    ).all(excludeId || null, excludeId || null, cutoff);

    const nearby = all
      .map(r => ({
        ...r,
        distance_m: haversineMeters(parseFloat(lat), parseFloat(lng), r.lat, r.lng),
        media_urls: JSON.parse(r.media_urls || '[]'),
      }))
      .filter(r => r.distance_m <= parseFloat(radius))
      .sort((a, b) => a.distance_m - b.distance_m);
    return Promise.resolve({ rows: nearby });
  }

  // ── Spatial: bounding box map query ────────────────────
  if (text.includes('ST_Within') && text.includes('ST_MakeEnvelope')) {
    const [minLng, minLat, maxLng, maxLat] = params;
    const rows = db.prepare(
      `SELECT * FROM reports WHERE lat IS NOT NULL AND is_merged = 0
       AND status NOT IN ('false_report','moderation')
       AND lng BETWEEN ? AND ? AND lat BETWEEN ? AND ?
       ORDER BY created_at DESC LIMIT 500`
    ).all(minLng, maxLng, minLat, maxLat)
     .map(r => ({ ...r, media_urls: JSON.parse(r.media_urls || '[]') }));
    return Promise.resolve({ rows });
  }

  // ── Spatial: ST_MakePoint INSERT ───────────────────────
  if (text.includes('ST_SetSRID(ST_MakePoint') && text.includes('INSERT INTO reports')) {
    // Extract lat/lng from params (they are the last 2 positional before lat/lng slots)
    const sqliteText = text
      .replace(/ST_SetSRID\(ST_MakePoint\(\$\d+,\s*\$\d+\),\s*4326\)/g, 'NULL')
      .replace(/,\s*ST_X\(location::geometry\)\s+AS\s+lng/g, '')
      .replace(/,\s*ST_Y\(location::geometry\)\s+AS\s+lat/g, '');

    const converted = pgToSqlite(sqliteText);
    const lngIdx = text.match(/ST_MakePoint\(\$(\d+),\s*\$(\d+)\)/);
    const lngParam = lngIdx ? parseFloat(params[parseInt(lngIdx[1]) - 1]) : null;
    const latParam = lngIdx ? parseFloat(params[parseInt(lngIdx[2]) - 1]) : null;

    // Remove the ST_MakePoint params from the list
    const filteredParams = params.slice(0, params.length - 2);

    let row;
    try {
      const stmt = db.prepare(converted);
      row = stmt.get(...filteredParams);
    } catch {
      // Fallback: run without the spatial params
      const simpleSql = pgToSqlite(
        `INSERT INTO reports
           (reporter_id, media_urls, transcript, description, location_address,
            severity, category, ai_category, ai_confidence, authority_id,
            trust_score, status, lat, lng)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         RETURNING *`
      );
      const p = params.slice(0, 12);
      p.push(latParam, lngParam);
      row = db.prepare(simpleSql).get(...p);
    }

    if (row) {
      row.media_urls = JSON.parse(row.media_urls || '[]');
      row.lat = latParam;
      row.lng = lngParam;
    }
    return Promise.resolve({ rows: row ? [row] : [] });
  }

  // ── Generic ST_X / ST_Y extraction (SELECT queries) ───
  let cleanText = text
    .replace(/ST_X\(r\.location::geometry\)\s+AS\s+lng/g, 'r.lng')
    .replace(/ST_Y\(r\.location::geometry\)\s+AS\s+lat/g, 'r.lat')
    .replace(/ST_X\(location::geometry\)\s+AS\s+lng/g, 'lng')
    .replace(/ST_Y\(location::geometry\)\s+AS\s+lat/g, 'lat')
    .replace(/::geography/g, '')
    .replace(/::jsonb/g, '')
    .replace(/::geometry/g, '')
    .replace(/::uuid/g, '')
    .replace(/::INTERVAL/g, '')
    .replace(/GEOMETRY\(POINT,\s*4326\)/g, 'REAL')
    .replace(/EXTRACT\(EPOCH FROM[^)]+\)\s*\/\s*60/g, '0')
    .replace(/json_object_agg\([^)]+\)/g, "'{}'"  )
    .replace(/ON CONFLICT DO NOTHING/g, 'ON CONFLICT DO NOTHING')
    .replace(/RETURNING \*/g, 'RETURNING *')
    .replace(/NOW\(\)/g, "datetime('now')")
    .replace(/gen_random_uuid\(\)/g, "(lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-4'||substr(lower(hex(randomblob(2))),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(lower(hex(randomblob(2))),2)||'-'||lower(hex(randomblob(6))))")
    .replace(/uuid_generate_v4\(\)/g, "(lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-4'||substr(lower(hex(randomblob(2))),2)||'-'||substr('89ab',abs(random())%4+1,1)||substr(lower(hex(randomblob(2))),2)||'-'||lower(hex(randomblob(6))))")
    .replace(/INTERVAL '(\d+) hours'/g, (_, n) => `'-${n} hours'`)
    .replace(/NOW\(\)\s*-\s*\('(\d+)'\s*\|\|\s*' hours'\)::INTERVAL/g, "datetime('now', '-$1 hours')")
    .replace(/\(\$\d+ \|\| ' hours'\)::INTERVAL/g, "'-72 hours'") // fallback
    .replace(/GREATEST\(0,\s*LEAST\(2,\s*trust_score\s*\+\s*\$1\)\)/g, 'MAX(0, MIN(2, trust_score + ?))')
    ;

  const converted = pgToSqlite(cleanText);

  try {
    const stmt = db.prepare(converted);
    const isSelect = /^\s*(SELECT|WITH|PRAGMA)/i.test(converted);
    const isInsert = /^\s*INSERT/i.test(converted) && /RETURNING/i.test(converted);

    let rows;
    if (isSelect) {
      rows = stmt.all(...params);
    } else if (isInsert) {
      rows = [stmt.get(...params)].filter(Boolean);
    } else {
      const info = stmt.run(...params);
      rows = [{ count: String(info.changes), affected: info.changes }];
    }

    // Parse media_urls JSON in results
    rows = rows.map(r => {
      if (r && typeof r.media_urls === 'string') {
        try { r.media_urls = JSON.parse(r.media_urls); } catch {}
      }
      return r;
    });

    return Promise.resolve({ rows });
  } catch (err) {
    console.warn('[SQLite] Query error:', err.message.substring(0, 120));
    console.warn('[SQLite] SQL:', converted.substring(0, 200));
    return Promise.resolve({ rows: [] });
  }
}

async function getClient() {
  // SQLite is synchronous, no real transaction client needed
  // Return a mock client that uses the same query function
  return {
    query,
    release: () => {},
  };
}

module.exports = { query, getClient, pool: { end: () => {} } };
