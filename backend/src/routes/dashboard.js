const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

const authorityOrAdmin = requireRole('authority', 'admin');

// GET /api/dashboard/reports
router.get('/reports', requireAuth, authorityOrAdmin, dashboardController.getReports);

// GET /api/dashboard/analytics
router.get('/analytics', requireAuth, authorityOrAdmin, dashboardController.getAnalytics);

// GET /api/dashboard/moderation
router.get('/moderation', requireAuth, authorityOrAdmin, dashboardController.getModerationQueue);

module.exports = router;
