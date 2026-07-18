const { query } = require('../config/database');

const AuthorityModel = {
  /**
   * Find all authorities
   */
  async findAll() {
    const result = await query(
      `SELECT id, name, type, contact_phone, contact_email, on_call_phone, created_at
       FROM authorities ORDER BY name`
    );
    return result.rows;
  },

  /**
   * Find authority by ID
   */
  async findById(id) {
    const result = await query(
      `SELECT id, name, type, contact_phone, contact_email, on_call_phone,
              ST_AsGeoJSON(jurisdiction)::json AS jurisdiction_geojson,
              created_at
       FROM authorities WHERE id = $1`,
      [id]
    );
    return result.rows[0] || null;
  },

  /**
   * Find the authority whose jurisdiction contains a GPS point
   * Uses PostGIS ST_Within for spatial lookup
   */
  async findByLocation(lng, lat) {
    const result = await query(
      `SELECT id, name, type, contact_phone, on_call_phone
       FROM authorities
       WHERE ST_Within(
         ST_SetSRID(ST_MakePoint($1, $2), 4326),
         jurisdiction
       )
       LIMIT 1`,
      [lng, lat]
    );
    return result.rows[0] || null;
  },

  /**
   * Find the authority that best matches both hazard category and GPS location
   * Falls back to category-only if no spatial match
   */
  async findBestMatch(category, lng, lat) {
    // Category → authority type mapping
    const CATEGORY_TO_TYPE = {
      water_leakage: 'water_authority',
      flooding:      'water_authority',
      fire:          'fire_force',
      gas_leak:      'fire_force',
      road_accident: 'police',
      pothole:       'pwd',
      building_damage: 'pwd',
      tree_fall:     'pwd',
      electrical_hazard: 'kseb',
      waste_overflow: 'pwd',
      other:         'police',
    };
    const preferredType = CATEGORY_TO_TYPE[category] || 'police';

    // Spatial + type match first
    if (lng != null && lat != null) {
      const spatial = await query(
        `SELECT id, name, type, contact_phone, on_call_phone
         FROM authorities
         WHERE type = $1
           AND ST_Within(
             ST_SetSRID(ST_MakePoint($2, $3), 4326),
             jurisdiction
           )
         LIMIT 1`,
        [preferredType, lng, lat]
      );
      if (spatial.rows[0]) return spatial.rows[0];

      // Spatial-only (any type)
      const spatialAny = await query(
        `SELECT id, name, type, contact_phone, on_call_phone
         FROM authorities
         WHERE ST_Within(
           ST_SetSRID(ST_MakePoint($1, $2), 4326),
           jurisdiction
         )
         ORDER BY CASE WHEN type = $3 THEN 0 ELSE 1 END
         LIMIT 1`,
        [lng, lat, preferredType]
      );
      if (spatialAny.rows[0]) return spatialAny.rows[0];
    }

    // Fallback: type-only
    const typeOnly = await query(
      `SELECT id, name, type, contact_phone, on_call_phone
       FROM authorities WHERE type = $1 LIMIT 1`,
      [preferredType]
    );
    return typeOnly.rows[0] || null;
  },

  /**
   * Get analytics for an authority
   */
  async getAnalytics(authority_id) {
    const result = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status != 'resolved' AND status != 'false_report') AS open_count,
         COUNT(*) FILTER (WHERE status = 'resolved') AS resolved_count,
         COUNT(*) FILTER (WHERE status = 'false_report') AS false_count,
         COUNT(*) FILTER (WHERE severity IN ('high','critical')) AS urgent_count,
         ROUND(AVG(
           EXTRACT(EPOCH FROM (
             (SELECT timestamp FROM report_status_log
              WHERE report_id = r.id AND status = 'resolved'
              ORDER BY timestamp LIMIT 1)
             - r.created_at
           )) / 60
         )::numeric, 1) AS avg_resolution_minutes,
         json_object_agg(
           COALESCE(ai_category, 'unknown'),
           cat_count
         ) AS by_category
       FROM reports r
       LEFT JOIN LATERAL (
         SELECT ai_category, COUNT(*) AS cat_count
         FROM reports
         WHERE authority_id = $1
         GROUP BY ai_category
       ) cats ON TRUE
       WHERE r.authority_id = $1`,
      [authority_id]
    );
    return result.rows[0] || {};
  },
};

module.exports = AuthorityModel;
