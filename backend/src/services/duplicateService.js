/**
 * Duplicate Detection Service
 *
 * Identifies duplicate reports using:
 * 1. GPS proximity (within configurable radius)
 * 2. Same category
 * 3. Semantic text similarity via Gemini text-embedding-004
 *
 * When a duplicate is found, reports are merged (child points to parent).
 */

const { query }           = require('../config/database');
const { getTextEmbedding, cosineSimilarity } = require('./aiService');
const { v4: uuidv4 }      = require('uuid');

const DEDUP_RADIUS_M   = parseInt(process.env.DEDUP_RADIUS_M   || '200');   // meters
const DEDUP_HOURS      = parseInt(process.env.DEDUP_HOURS      || '24');    // hours back to look
const DEDUP_TEXT_SCORE = parseFloat(process.env.DEDUP_TEXT_SCORE || '0.82'); // cosine threshold

/**
 * Find candidate duplicate reports near a new report.
 * Returns sorted array of { report, similarity }.
 */
async function findNearbyDuplicates({ lat, lng, category, description, excludeId, radiusM = DEDUP_RADIUS_M }) {
  if (!lat || !lng) return [];

  const cutoff = new Date(Date.now() - DEDUP_HOURS * 3600 * 1000).toISOString();

  const result = await query(
    `SELECT * FROM reports
     WHERE status NOT IN ('resolved', 'false_report')
       AND is_merged = 0
       AND (? IS NULL OR id != ?)
       AND created_at > ?
     ORDER BY created_at DESC
     LIMIT 100`,
    [excludeId || null, excludeId || null, cutoff]
  );

  const candidates = result.rows;

  // ── Filter 1: GPS distance ─────────────────────────────
  function haversineM(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2)**2 +
              Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) * Math.sin(dLng/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }

  const nearby = candidates
    .filter(r => {
      if (!r.lat || !r.lng) return false;
      const dist = haversineM(parseFloat(lat), parseFloat(lng), parseFloat(r.lat), parseFloat(r.lng));
      r._distanceM = dist;
      return dist <= radiusM;
    })
    .filter(r => !category || !r.ai_category || r.ai_category === category);

  if (nearby.length === 0) return [];

  // ── Filter 2: Gemini semantic embedding similarity ─────
  if (description?.trim() && nearby.some(r => r.description)) {
    let newEmbed = null;
    try { newEmbed = await getTextEmbedding(description); } catch {}

    for (const r of nearby) {
      r._textSimilarity = 0;
      if (newEmbed && r.description) {
        try {
          const candidateEmbed = await getTextEmbedding(r.description);
          r._textSimilarity = cosineSimilarity(newEmbed, candidateEmbed);
        } catch {}
      }
    }

    // Compute composite score: distance + text + category match
    return nearby
      .map(r => {
        const distScore  = Math.max(0, 1 - r._distanceM / radiusM);
        const textScore  = r._textSimilarity || 0;
        const catScore   = r.ai_category === category ? 0.3 : 0;
        const composite  = distScore * 0.4 + textScore * 0.5 + catScore;
        return { report: r, similarity: composite, distanceM: Math.round(r._distanceM) };
      })
      .filter(c => c.similarity >= 0.45)
      .sort((a, b) => b.similarity - a.similarity);
  }

  // No description — use only GPS + category
  return nearby
    .map(r => ({
      report: r,
      similarity: Math.max(0, 1 - r._distanceM / radiusM),
      distanceM: Math.round(r._distanceM),
    }))
    .filter(c => c.similarity >= 0.5)
    .sort((a, b) => b.similarity - a.similarity);
}

/**
 * Merge a duplicate report into a parent.
 * - Marks child as merged
 * - Increments parent's merged_count
 * - Records in report_merges table
 */
async function mergeReport(parentId, duplicateId, similarityScore) {
  try {
    await query(
      `UPDATE reports SET is_merged = 1, parent_report_id = $1 WHERE id = $2`,
      [parentId, duplicateId]
    );
    await query(
      `UPDATE reports SET merged_count = merged_count + 1 WHERE id = $1`,
      [parentId]
    );
    const mergeId = uuidv4();
    await query(
      `INSERT INTO report_merges (id, parent_report_id, duplicate_report_id, similarity_score)
       VALUES ($1, $2, $3, $4)`,
      [mergeId, parentId, duplicateId, similarityScore]
    );
    console.log(`[Dedup] Merged ${duplicateId} → ${parentId} (score: ${similarityScore.toFixed(2)})`);
    return true;
  } catch (err) {
    console.error('[Dedup] Merge error:', err.message);
    return false;
  }
}

/**
 * Run full duplicate check for a newly created report.
 * Returns the parent report ID if merged, else null.
 */
async function checkAndMerge(newReport) {
  const { id, lat, lng, ai_category, description } = newReport;
  if (!lat && !lng) return null;

  const matches = await findNearbyDuplicates({
    lat, lng, category: ai_category, description, excludeId: id,
  });

  if (matches.length === 0) return null;

  // Best match above threshold → merge
  const best = matches[0];
  if (best.similarity >= 0.45) {
    await mergeReport(best.report.id, id, best.similarity);
    return best.report.id;
  }

  return null;
}

module.exports = { findNearbyDuplicates, mergeReport, checkAndMerge };
