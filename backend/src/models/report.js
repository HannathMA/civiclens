const { query, getClient } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const ReportModel = {
  /**
   * Create a new report — works with PostgreSQL+PostGIS and SQLite dev mode
   */
  async create({
    reporter_id, media_urls = [], transcript, description,
    lng, lat, location_address,
    severity, category,
    ai_category, ai_confidence,
    authority_id, trust_score = 1.0, status = 'pending',
  }) {
    const mediaJson = JSON.stringify(media_urls);
    const parsedLng = lng != null ? parseFloat(lng) : null;
    const parsedLat = lat != null ? parseFloat(lat) : null;

    // ── PostgreSQL + PostGIS path ─────────────────────────
    if (process.env.DATABASE_URL) {
      if (parsedLng != null && parsedLat != null) {
        const sql = `
          INSERT INTO reports
            (reporter_id, media_urls, transcript, description, location_address,
             severity, category, ai_category, ai_confidence, authority_id,
             trust_score, status, location)
          VALUES ($1,$2::jsonb,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
                  ST_SetSRID(ST_MakePoint($13,$14),4326))
          RETURNING *,
            ST_X(location::geometry) AS lng,
            ST_Y(location::geometry) AS lat`;
        return (await query(sql, [
          reporter_id, mediaJson, transcript || null, description || null,
          location_address || null, severity, category || null,
          ai_category || null, ai_confidence || null,
          authority_id || null, trust_score, status, parsedLng, parsedLat,
        ])).rows[0];
      } else {
        const sql = `
          INSERT INTO reports
            (reporter_id, media_urls, transcript, description, location_address,
             severity, category, ai_category, ai_confidence, authority_id, trust_score, status)
          VALUES ($1,$2::jsonb,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`;
        return (await query(sql, [
          reporter_id, mediaJson, transcript || null, description || null,
          location_address || null, severity, category || null,
          ai_category || null, ai_confidence || null,
          authority_id || null, trust_score, status,
        ])).rows[0];
      }
    }

    // ── SQLite path ───────────────────────────────────────
    const id = uuidv4();
    const sql = `
      INSERT INTO reports
        (id, reporter_id, media_urls, transcript, description, location_address,
         lat, lng, severity, category, ai_category, ai_confidence,
         authority_id, trust_score, status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *`;
    const row = (await query(sql, [
      id, reporter_id || null, mediaJson, transcript || null, description || null,
      location_address || null, parsedLat, parsedLng, severity,
      category || null, ai_category || null, ai_confidence || null,
      authority_id || null, trust_score, status,
    ])).rows[0];
    if (row) { row.lat = parsedLat; row.lng = parsedLng; }
    return row;
  },

  /**
   * Find a report by ID (includes lat/lng extracted from geometry)
   */
  async findById(id) {
    const result = await query(
      `SELECT r.*,
              ST_X(r.location::geometry) AS lng,
              ST_Y(r.location::geometry) AS lat,
              u.name  AS reporter_name,
              a.name  AS authority_name, a.type AS authority_type
       FROM reports r
       LEFT JOIN users       u ON r.reporter_id  = u.id
       LEFT JOIN authorities a ON r.authority_id = a.id
       WHERE r.id = $1`,
      [id]
    );
    return result.rows[0] || null;
  },

  /**
   * Get reports belonging to a citizen
   */
  async findByReporter(reporter_id, { limit = 20, offset = 0 } = {}) {
    const result = await query(
      `SELECT r.*,
              ST_X(r.location::geometry) AS lng,
              ST_Y(r.location::geometry) AS lat,
              a.name AS authority_name
       FROM reports r
       LEFT JOIN authorities a ON r.authority_id = a.id
       WHERE r.reporter_id = $1
       ORDER BY r.created_at DESC
       LIMIT $2 OFFSET $3`,
      [reporter_id, limit, offset]
    );
    return result.rows;
  },

  /**
   * Get reports within an authority's jurisdiction
   */
  async findByAuthority(authority_id, { status, severity, category, limit = 100, offset = 0 } = {}) {
    const conditions = ['r.authority_id = $1'];
    const params = [authority_id];
    let idx = 2;
    if (status)   { conditions.push(`r.status = $${idx++}`);   params.push(status); }
    if (severity) { conditions.push(`r.severity = $${idx++}`); params.push(severity); }
    if (category) { conditions.push(`r.category = $${idx++}`); params.push(category); }

    const result = await query(
      `SELECT r.*,
              ST_X(r.location::geometry) AS lng,
              ST_Y(r.location::geometry) AS lat,
              u.name AS reporter_name, u.phone AS reporter_phone
       FROM reports r
       LEFT JOIN users u ON r.reporter_id = u.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY
         CASE r.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
         r.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    );
    return result.rows;
  },

  /**
   * Get nearby open reports within radius (meters) and time window (hours)
   */
  async findNearby({ lng, lat, radiusMeters = 200, hours = 72, excludeId = null }) {
    const result = await query(
      `SELECT r.*,
              ST_X(r.location::geometry) AS lng,
              ST_Y(r.location::geometry) AS lat,
              ST_Distance(
                r.location::geography,
                ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
              ) AS distance_m
       FROM reports r
       WHERE r.location IS NOT NULL
         AND r.status NOT IN ('resolved','false_report')
         AND r.is_merged = FALSE
         AND ($3::uuid IS NULL OR r.id != $3::uuid)
         AND ST_DWithin(
               r.location::geography,
               ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
               $4
             )
         AND r.created_at > NOW() - ($5 || ' hours')::INTERVAL
       ORDER BY distance_m ASC`,
      [lng, lat, excludeId, radiusMeters, hours]
    );
    return result.rows;
  },

  /**
   * Update report status
   */
  async updateStatus(id, status, updated_by, notes = null) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const updated = await client.query(
        `UPDATE reports SET status = $1, updated_at = NOW()
         WHERE id = $2 RETURNING *`,
        [status, id]
      );
      await client.query(
        `INSERT INTO report_status_log (report_id, status, updated_by, notes)
         VALUES ($1, $2, $3, $4)`,
        [id, status, updated_by, notes]
      );
      await client.query('COMMIT');
      return updated.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Update AI classification fields
   */
  async updateClassification(id, { ai_category, ai_confidence, authority_id, status }) {
    const result = await query(
      `UPDATE reports
       SET ai_category = $1, ai_confidence = $2,
           authority_id = COALESCE($3, authority_id),
           status = COALESCE($4, status),
           updated_at = NOW()
       WHERE id = $5 RETURNING *`,
      [ai_category, ai_confidence, authority_id, status, id]
    );
    return result.rows[0];
  },

  /**
   * Mark a report as merged into a parent
   */
  async markMerged(duplicateId, parentId, similarityScore) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE reports SET is_merged = TRUE, parent_report_id = $1, updated_at = NOW()
         WHERE id = $2`,
        [parentId, duplicateId]
      );
      await client.query(
        `UPDATE reports SET merged_count = merged_count + 1 WHERE id = $1`,
        [parentId]
      );
      await client.query(
        `INSERT INTO report_merges (parent_report_id, duplicate_report_id, similarity_score)
         VALUES ($1, $2, $3)`,
        [parentId, duplicateId, similarityScore]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Get all public (non-merged, non-false) reports for the map
   */
  async getPublicMap({ bounds } = {}) {
    let sql = `
      SELECT r.id, r.ai_category, r.category, r.severity, r.status,
             r.merged_count, r.created_at, r.location_address,
             ST_X(r.location::geometry) AS lng,
             ST_Y(r.location::geometry) AS lat
      FROM reports r
      WHERE r.location IS NOT NULL
        AND r.is_merged = FALSE
        AND r.status NOT IN ('false_report','moderation')
    `;
    if (bounds) {
      // bounds = { minLng, minLat, maxLng, maxLat }
      sql += ` AND ST_Within(
                 r.location::geometry,
                 ST_MakeEnvelope($1, $2, $3, $4, 4326)
               )`;
      return (await query(sql, [bounds.minLng, bounds.minLat, bounds.maxLng, bounds.maxLat])).rows;
    }
    sql += ' ORDER BY r.created_at DESC LIMIT 500';
    return (await query(sql)).rows;
  },
};

module.exports = ReportModel;
