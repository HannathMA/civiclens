const router = require('express').Router();
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

// POST /api/auth/send-otp
router.post('/send-otp',   authController.sendOtp);

// POST /api/auth/verify-otp
router.post('/verify-otp', authController.verifyOtp);

// GET  /api/auth/me  (protected)
router.get('/me',          requireAuth, authController.getMe);

// POST /api/auth/register — complete profile for new users (protected)
router.post('/register',   requireAuth, authController.register);

// PATCH /api/auth/me — update profile (protected)
router.patch('/me',        requireAuth, authController.updateMe);

module.exports = router;
