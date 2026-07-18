const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const reportController = require('../controllers/reportController');

// Public: map view
router.get('/public-map', reportController.getPublicMap);

// Citizen: submit report (auth optional — allow anonymous)
router.post(
  '/',
  (req, res, next) => {
    // Allow unauthenticated submissions but attach user if token present
    const auth = req.headers.authorization;
    if (auth) {
      const { requireAuth: ra } = require('../middleware/auth');
      return ra(req, res, next);
    }
    req.user = null;
    next();
  },
  upload.array('files', 5),
  reportController.create
);

// Citizen: my reports
router.get('/mine', requireAuth, reportController.getMine);

// Any authenticated: get single report
router.get('/:id', requireAuth, reportController.getById);

// Authority/Admin: update status
router.patch(
  '/:id/status',
  requireAuth,
  requireRole('authority', 'admin'),
  reportController.updateStatus
);

module.exports = router;
