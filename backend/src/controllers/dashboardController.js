const AuthorityModel = require('../models/authority');
const ReportModel    = require('../models/report');
const { query }      = require('../config/database');

/**
 * GET /api/dashboard/reports
 * Authority: their reports. Admin: all reports.
 */
exports.getReports = async (req, res, next) => {
  try {
    const { role, authorityId } = req.user;
    const { status, severity, category, limit = 100, offset = 0 } = req.query;

    let reports;
    if (role === 'admin') {
      // Admin sees everything
      const conditions = ['1=1'];
      const params = [];
      let idx = 1;
      if (status)   { conditions.push(`r.status = $${idx++}`);   params.push(status); }
      if (severity) { conditions.push(`r.severity = $${idx++}`); params.push(severity); }
      if (category) { conditions.push(`r.ai_category = $${idx++}`); params.push(category); }
      const result = await query(
        `SELECT r.*, ST_X(r.location::geometry) AS lng, ST_Y(r.location::geometry) AS lat,
                u.name AS reporter_name, a.name AS authority_name
         FROM reports r
         LEFT JOIN users u ON r.reporter_id = u.id
         LEFT JOIN authorities a ON r.authority_id = a.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY CASE r.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
                  r.created_at DESC
         LIMIT $${idx} OFFSET $${idx+1}`,
        [...params, parseInt(limit), parseInt(offset)]
      );
      reports = result.rows;
    } else {
      reports = await ReportModel.findByAuthority(authorityId, {
        status, severity, category,
        limit: parseInt(limit),
        offset: parseInt(offset),
      });
    }
    res.json({ reports, total: reports.length });
  } catch (err) { next(err); }
};

/**
 * GET /api/dashboard/analytics
 */
exports.getAnalytics = async (req, res, next) => {
  try {
    const { role, authorityId } = req.user;
    const aid = role === 'admin' ? null : authorityId;

    const condition = aid ? `WHERE r.authority_id = $1` : '';
    const params    = aid ? [aid] : [];

    const [totals, byCategory, bySeverity, recentTrend] = await Promise.all([
      query(
        `SELECT
           COUNT(*) FILTER (WHERE status NOT IN ('resolved','false_report')) AS open,
           COUNT(*) FILTER (WHERE status = 'resolved') AS resolved,
           COUNT(*) FILTER (WHERE status = 'false_report') AS false_reports,
           COUNT(*) FILTER (WHERE severity IN ('high','critical') AND status != 'resolved') AS urgent,
           COUNT(*) AS total
         FROM reports r ${condition}`,
        params
      ),
      query(
        `SELECT COALESCE(ai_category,'unknown') AS category, COUNT(*) AS count
         FROM reports r ${condition}
         GROUP BY ai_category ORDER BY count DESC`,
        params
      ),
      query(
        `SELECT severity, COUNT(*) AS count
         FROM reports r ${condition}
         GROUP BY severity ORDER BY count DESC`,
        params
      ),
      query(
        `SELECT DATE(created_at) AS date, COUNT(*) AS count
         FROM reports r ${condition}
         AND created_at > datetime('now', '-30 days')
         GROUP BY DATE(created_at) ORDER BY date`,
        params
      ),
    ]);

    res.json({
      totals: totals.rows[0],
      byCategory: byCategory.rows,
      bySeverity: bySeverity.rows,
      recentTrend: recentTrend.rows,
    });
  } catch (err) { next(err); }
};

/**
 * GET /api/dashboard/moderation
 * Returns reports in the moderation queue
 */
exports.getModerationQueue = async (req, res, next) => {
  try {
    const { role } = req.user;
    if (!['authority','admin'].includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const result = await query(
      `SELECT r.*, ST_X(r.location::geometry) AS lng, ST_Y(r.location::geometry) AS lat,
              u.name AS reporter_name, u.phone AS reporter_phone, u.trust_score AS reporter_trust
       FROM reports r
       LEFT JOIN users u ON r.reporter_id = u.id
       WHERE r.status = 'moderation'
       ORDER BY r.created_at ASC
       LIMIT 50`
    );
    res.json({ reports: result.rows });
  } catch (err) { next(err); }
};
