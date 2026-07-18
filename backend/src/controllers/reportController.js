const ReportModel    = require('../models/report');
const UserModel      = require('../models/user');
const AuthorityModel = require('../models/authority');
const aiService      = require('../services/aiService');
const storageService = require('../services/storageService');
const escalationService = require('../services/escalationService');
const duplicateService  = require('../services/duplicateService');
const { getFileUrl } = require('../middleware/upload');
const { SAFETY_TIPS, STATUS } = require('../config/constants');

/**
 * POST /api/reports
 * Multipart: photos[], audio, + JSON fields
 */
exports.create = async (req, res, next) => {
  try {
    const { userId, role } = req.user || {};
    const {
      description, severity, category,
      lat, lng, location_address,
    } = req.body;

    if (!severity) return res.status(400).json({ error: 'severity is required' });
    if (!description && (!req.files || req.files.length === 0)) {
      return res.status(400).json({ error: 'At least one of: description, photo, or audio is required' });
    }

    // ── 1. Process uploaded files ───────────────────────────
    const mediaUrls = [];
    if (req.files?.length) {
      for (const file of req.files) {
        const url = await storageService.store(file, req);
        const type = file.mimetype.startsWith('audio') ? 'audio' : 'photo';
        mediaUrls.push({ type, url, originalName: file.originalname });
      }
    }

    const audioFile = req.files?.find(f => f.mimetype.startsWith('audio'));
    const imagePaths = (req.files || [])
      .filter(f => f.mimetype.startsWith('image'))
      .map(f => f.path);
    const audioPath = audioFile?.path || null;

    // ── 3. Unified Gemini AI classification ─────────────────
    //    Handles: vision, audio transcription, text, fake-score, safety tips
    const user = userId ? await UserModel.findById(userId) : null;
    const userTrustScore = user?.trust_score ?? 1.0;

    let transcript        = req.body.transcript || null;
    let ai_category       = category || 'other';
    let ai_confidence     = 0.5;
    let safetyTips        = [];
    let genuineScore      = 1.0;
    let fakeRecommendation = 'keep';
    let authorityType     = null;

    try {
      const aiResult = await aiService.classifyReport({
        imagePaths,
        audioPath,
        description: description || null,
        severity,
        mediaCount: (req.files || []).length,
        userTrustScore,
      });
      ai_category        = category || aiResult.category;
      ai_confidence      = aiResult.confidence;
      safetyTips         = aiResult.safetyTips || [];
      genuineScore       = aiResult.genuineScore ?? 1.0;
      fakeRecommendation = aiResult.fakeRecommendation || 'keep';
      authorityType      = aiResult.authorityType;
      if (aiResult.transcript && !transcript) transcript = aiResult.transcript;
    } catch (e) {
      console.warn('[Gemini] Classification failed:', e.message);
    }

    // ── 4. Route to authority by GPS + category ──────────────
    const parsedLng = lng ? parseFloat(lng) : null;
    const parsedLat = lat ? parseFloat(lat) : null;
    let authority = null;
    try {
      authority = await AuthorityModel.findBestMatch(ai_category, parsedLng, parsedLat);
    } catch {}

    // ── 5. Trust score & status ──────────────────────────────
    const trust_score = genuineScore * (userTrustScore / 1.0);
    const status = (fakeRecommendation === 'reject' || trust_score < 0.3)
      ? STATUS.MODERATION
      : STATUS.PENDING;

    // ── 6. Create report in DB ───────────────────────────────
    const report = await ReportModel.create({
      reporter_id: userId || null,
      media_urls: mediaUrls,
      transcript,
      description: description || null,
      lng: parsedLng,
      lat: parsedLat,
      location_address: location_address || null,
      severity,
      category: category || null,
      ai_category,
      ai_confidence,
      authority_id: authority?.id || null,
      trust_score,
      status,
    });

    if (userId) await UserModel.incrementReportCount(userId);

    // ── 7. Duplicate detection (async, non-blocking) ────────
    if (parsedLng && parsedLat) {
      duplicateService.checkAndMerge(report).catch(console.warn);
    }

    // ── 8. Escalation for high/critical ─────────────────────
    if (['high', 'critical'].includes(severity) && status !== STATUS.MODERATION) {
      escalationService.escalate(report, { user, authority, io: req.io }).catch(console.warn);
    }

    // ── 9. Broadcast new report to authority room ────────────
    if (req.io && authority?.id) {
      req.io.to(`authority:${authority.id}`).emit('new_report', {
        id: report.id,
        severity: report.severity,
        ai_category: report.ai_category,
        location_address: report.location_address,
        created_at: report.created_at,
      });
    }

    // ── 10. Respond — include Gemini safety tips ─────────────
    res.status(201).json({
      report: {
        ...report,
        authority_name: authority?.name || null,
      },
      safetyTips: safetyTips.length ? safetyTips : (SAFETY_TIPS[ai_category] || []),
      aiProvider: process.env.GEMINI_API_KEY ? 'gemini' : 'fallback',
      message: 'Report submitted successfully',
    });
  } catch (err) { next(err); }
};

/**
 * GET /api/reports/:id
 */
exports.getById = async (req, res, next) => {
  try {
    const report = await ReportModel.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });

    // Citizens can only see their own reports; authorities see their jurisdiction
    const { userId, role, authorityId } = req.user || {};
    if (role === 'citizen' && report.reporter_id !== userId) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (role === 'authority' && report.authority_id !== authorityId) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    res.json({ report });
  } catch (err) { next(err); }
};

/**
 * GET /api/reports/mine
 */
exports.getMine = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { limit = 20, offset = 0 } = req.query;
    const reports = await ReportModel.findByReporter(userId, {
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    res.json({ reports });
  } catch (err) { next(err); }
};

/**
 * GET /api/reports/public-map
 */
exports.getPublicMap = async (req, res, next) => {
  try {
    const { minLng, minLat, maxLng, maxLat } = req.query;
    const bounds = (minLng && minLat && maxLng && maxLat)
      ? { minLng: +minLng, minLat: +minLat, maxLng: +maxLng, maxLat: +maxLat }
      : null;
    const reports = await ReportModel.getPublicMap({ bounds });
    res.json({ reports });
  } catch (err) { next(err); }
};

/**
 * PATCH /api/reports/:id/status
 * Authority only
 */
exports.updateStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const { userId, role, authorityId } = req.user;

    const existing = await ReportModel.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Report not found' });

    if (role === 'authority' && existing.authority_id !== authorityId) {
      return res.status(403).json({ error: 'This report is not in your jurisdiction' });
    }

    const VALID = ['received','in_progress','resolved','false_report','moderation','pending'];
    if (!VALID.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID.join(', ')}` });
    }

    const updated = await ReportModel.updateStatus(req.params.id, status, userId, notes);

    // Trust score adjustments
    if (status === 'false_report' && existing.reporter_id) {
      await UserModel.adjustTrustScore(existing.reporter_id, -0.3);
    }
    if (status === 'resolved' && existing.reporter_id) {
      await UserModel.adjustTrustScore(existing.reporter_id, 0.05);
    }

    // Notify citizen via Socket.IO
    if (req.io && existing.reporter_id) {
      req.io.to(`user:${existing.reporter_id}`).emit('report_status_update', {
        reportId: req.params.id,
        status,
        notes,
        updatedAt: new Date().toISOString(),
      });
    }

    res.json({ report: updated, message: 'Status updated' });
  } catch (err) { next(err); }
};
