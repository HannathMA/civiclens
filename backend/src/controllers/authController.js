const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query } = require('../config/database');
const UserModel  = require('../models/user');
const { signToken } = require('../middleware/auth');

// ── OTP helpers ────────────────────────────────────────────

function generateOtp() {
  return process.env.MOCK_OTP === 'true'
    ? process.env.MOCK_OTP_CODE || '123456'
    : String(Math.floor(100000 + Math.random() * 900000));
}

async function sendOtp(phone, otp) {
  if (process.env.MOCK_OTP === 'true') {
    console.log(`\n📱 [MOCK OTP] Phone: ${phone}  OTP: ${otp}\n`);
    return;
  }
  // Real Twilio send — wired in smsService
  const smsService = require('../services/smsService');
  await smsService.sendSms(phone, `Your CivicLens verification code is: ${otp}. Valid for 10 minutes.`);
}

// ── Controllers ────────────────────────────────────────────

/**
 * POST /api/auth/send-otp
 * Body: { phone }
 */
exports.sendOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone || !/^\+?[0-9]{10,15}$/.test(phone.replace(/\s/g, ''))) {
      return res.status(400).json({ error: 'Valid phone number required' });
    }

    // Rate-limit: max 5 OTPs per phone per hour
    const skipRateLimit = process.env.MOCK_OTP === 'true' || !process.env.NODE_ENV || process.env.NODE_ENV === 'development';
    const recent = await query(
      `SELECT COUNT(*) AS cnt FROM otp_sessions
       WHERE phone = $1 AND created_at > datetime('now', '-1 hour')`,
      [phone]
    );
    const recentCount = parseInt(recent.rows[0]?.cnt ?? recent.rows[0]?.['COUNT(*)'] ?? 0);
    if (!skipRateLimit && recentCount >= 5) {
      return res.status(429).json({ error: 'Too many OTP requests. Try again later.' });
    }

    const otp = generateOtp();
    const hash = await bcrypt.hash(otp, 10);
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const sessionId = require('uuid').v4();

    await query(
      `INSERT INTO otp_sessions (id, phone, otp_hash, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [sessionId, phone, hash, expires]
    );

    await sendOtp(phone, otp);

    res.json({
      message: 'OTP sent successfully',
      ...(process.env.MOCK_OTP === 'true' && { mock_otp: otp }),
    });
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/verify-otp
 * Body: { phone, otp, name? }
 */
exports.verifyOtp = async (req, res, next) => {
  try {
    const { phone, otp, name } = req.body;
    if (!phone || !otp) {
      return res.status(400).json({ error: 'Phone and OTP are required' });
    }

    // Get most recent unverified session
    const now = new Date().toISOString();
    const sessionResult = await query(
      `SELECT * FROM otp_sessions
       WHERE phone = $1 AND verified = 0 AND expires_at > $2
       ORDER BY created_at DESC LIMIT 1`,
      [phone, now]
    );
    const session = sessionResult.rows[0];

    if (!session) {
      return res.status(400).json({ error: 'OTP expired or not found. Please request a new one.' });
    }

    // Track failed attempts
    await query(
      `UPDATE otp_sessions SET attempts = attempts + 1 WHERE id = $1`,
      [session.id]
    );

    const attempts = (session.attempts || 0) + 1;
    if (attempts >= 5) {
      return res.status(429).json({ error: 'Too many failed attempts. Request a new OTP.' });
    }

    const valid = await bcrypt.compare(String(otp), session.otp_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Incorrect OTP' });
    }

    // Mark session verified
    await query(
      `UPDATE otp_sessions SET verified = 1 WHERE id = $1`,  
      [session.id]
    );

    // Upsert user
    let user = await UserModel.findByPhone(phone);
    if (!user) {
      user = await UserModel.create({ phone, name: name || null });
    } else if (name && !user.name) {
      await query(`UPDATE users SET name = $1 WHERE id = $2`, [name, user.id]);
      user.name = name;
    }

    await UserModel.touchLogin(user.id);

    const token = signToken({
      userId: user.id,
      phone: user.phone,
      role: user.role,
      authorityId: user.authority_id || null,
    });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        authority_id: user.authority_id,
      },
    });
  } catch (err) { next(err); }
};

/**
 * GET /api/auth/me
 * Returns current authenticated user
 */
exports.getMe = async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/register
 * Complete profile for a new user (called from RegisterPage)
 * Body: { name, phone, address }
 */
exports.register = async (req, res, next) => {
  try {
    const { name, address } = req.body;
    const userId = req.user?.userId;

    if (!userId) return res.status(401).json({ error: 'Not authenticated' });
    if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });

    await query(
      `UPDATE users SET name = $1, address = $2 WHERE id = $3`,
      [name.trim(), address || null, userId]
    );

    const user = await UserModel.findById(userId);

    const token = signToken({
      userId: user.id,
      phone:  user.phone,
      role:   user.role,
      authorityId: user.authority_id || null,
    });

    res.json({ message: 'Profile updated', user, token });
  } catch (err) { next(err); }
};

/**
 * PATCH /api/auth/me
 * Update current user's profile
 */
exports.updateMe = async (req, res, next) => {
  try {
    const { name, address } = req.body;
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const updates = [];
    const vals    = [];

    if (name?.trim())         { updates.push(`name = $${updates.length + 1}`);    vals.push(name.trim()); }
    if (address !== undefined) { updates.push(`address = $${updates.length + 1}`); vals.push(address); }

    if (updates.length) {
      vals.push(userId);
      await query(`UPDATE users SET ${updates.join(', ')} WHERE id = $${vals.length}`, vals);
    }

    const user = await UserModel.findById(userId);
    res.json({ user });
  } catch (err) { next(err); }
};

