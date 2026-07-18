/**
 * Seed script — works with both PostgreSQL + PostGIS AND SQLite dev mode.
 * Run: node src/scripts/seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { query } = require('../config/database');
const bcrypt = require('bcryptjs');

// 5 demo authority zones for Thiruvananthapuram area
// bbox columns used for SQLite spatial approximation
// jurisdiction WKT used for PostGIS
const AUTHORITIES = [
  {
    name:          'Thiruvananthapuram Fire & Rescue Services',
    type:          'fire_force',
    contact_phone: '+914712555599',
    contact_email: 'fire.tvm@kerala.gov.in',
    on_call_phone: '+919400000001',
    // bbox (lng: 76.8–77.1, lat: 8.4–8.6)
    min_lng: 76.8, max_lng: 77.1, min_lat: 8.4, max_lat: 8.6,
    wkt: 'MULTIPOLYGON(((76.8 8.4, 77.1 8.4, 77.1 8.6, 76.8 8.6, 76.8 8.4)))',
  },
  {
    name:          'Thiruvananthapuram City Police',
    type:          'police',
    contact_phone: '+914712444100',
    contact_email: 'police.tvm@kerala.gov.in',
    on_call_phone: '+919400000002',
    min_lng: 76.8, max_lng: 77.1, min_lat: 8.3, max_lat: 8.55,
    wkt: 'MULTIPOLYGON(((76.8 8.3, 77.1 8.3, 77.1 8.55, 76.8 8.55, 76.8 8.3)))',
  },
  {
    name:          'Kerala PWD — Thiruvananthapuram Division',
    type:          'pwd',
    contact_phone: '+914712323232',
    contact_email: 'pwd.tvm@kerala.gov.in',
    on_call_phone: '+919400000003',
    min_lng: 76.75, max_lng: 77.15, min_lat: 8.2, max_lat: 8.65,
    wkt: 'MULTIPOLYGON(((76.75 8.2, 77.15 8.2, 77.15 8.65, 76.75 8.65, 76.75 8.2)))',
  },
  {
    name:          'KSEB Thiruvananthapuram Circle',
    type:          'kseb',
    contact_phone: '+914712115050',
    contact_email: 'kseb.tvm@kseb.in',
    on_call_phone: '+919400000004',
    min_lng: 76.8, max_lng: 77.05, min_lat: 8.35, max_lat: 8.6,
    wkt: 'MULTIPOLYGON(((76.8 8.35, 77.05 8.35, 77.05 8.6, 76.8 8.6, 76.8 8.35)))',
  },
  {
    name:          'Kerala Water Authority — TVM South',
    type:          'water_authority',
    contact_phone: '+914712301616',
    contact_email: 'kwa.tvm@kerala.gov.in',
    on_call_phone: '+919400000005',
    min_lng: 76.85, max_lng: 77.0, min_lat: 8.38, max_lat: 8.56,
    wkt: 'MULTIPOLYGON(((76.85 8.38, 77.0 8.38, 77.0 8.56, 76.85 8.56, 76.85 8.38)))',
  },
];

const isPostgres = () => !!process.env.DATABASE_URL;

async function seed() {
  console.log('🌱 Seeding authorities...\n');

  for (const a of AUTHORITIES) {
    if (isPostgres()) {
      await query(
        `INSERT INTO authorities
           (name, type, jurisdiction, contact_phone, contact_email, on_call_phone)
         VALUES ($1, $2, ST_GeomFromText($3, 4326), $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [a.name, a.type, a.wkt, a.contact_phone, a.contact_email, a.on_call_phone]
      );
    } else {
      // SQLite: store bbox + WKT for reference
      await query(
        `INSERT OR IGNORE INTO authorities
           (id, name, type, jurisdiction_json, contact_phone, contact_email, on_call_phone,
            min_lng, max_lng, min_lat, max_lat)
         VALUES (
           (lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-4'||
            substr(lower(hex(randomblob(2))),2)||'-'||
            substr('89ab',abs(random())%4+1,1)||substr(lower(hex(randomblob(2))),2)||'-'||
            lower(hex(randomblob(6)))),
           ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [a.name, a.type, a.wkt, a.contact_phone, a.contact_email, a.on_call_phone,
         a.min_lng, a.max_lng, a.min_lat, a.max_lat]
      );
    }
    console.log(`  ✓ ${a.name}`);
  }

  // Demo OTP hash for 123456
  const otpHash = await bcrypt.hash('123456', 10);

  // Demo authority user
  const authResult = await query(
    `SELECT id FROM authorities WHERE type = 'fire_force' LIMIT 1`
  );
  const authId = authResult.rows[0]?.id;

  if (isPostgres()) {
    await query(
      `INSERT INTO users (phone, name, role, authority_id, verified_at)
       VALUES ($1, $2, 'authority', $3, NOW())
       ON CONFLICT (phone) DO NOTHING`,
      ['+910000000000', 'Demo Authority Admin', authId]
    );
    await query(
      `INSERT INTO users (phone, name, role, verified_at)
       VALUES ($1, 'Demo Citizen', 'citizen', NOW())
       ON CONFLICT (phone) DO NOTHING`,
      ['+911111111111']
    );
  } else {
    const makeId = () => {
      const b = () => Math.random().toString(16).substring(2, 10);
      return `${b().slice(0,8)}-${b().slice(0,4)}-4${b().slice(0,3)}-${b().slice(0,4)}-${b()}${b().slice(0,4)}`;
    };
    await query(
      `INSERT OR IGNORE INTO users (id, phone, name, role, authority_id, verified_at)
       VALUES (?, ?, 'Demo Authority Admin', 'authority', ?, datetime('now'))`,
      [makeId(), '+910000000000', authId]
    );
    await query(
      `INSERT OR IGNORE INTO users (id, phone, name, role, verified_at)
       VALUES (?, '+911111111111', 'Demo Citizen', 'citizen', datetime('now'))`,
      [makeId()]
    );
  }

  console.log('\n  ✓ Demo authority user:  +910000000000  (OTP: 123456)');
  console.log('  ✓ Demo citizen:         +911111111111  (OTP: 123456)');
  console.log('\n✅ Seed complete!\n');
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
