const { query } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const UserModel = {
  /**
   * Find user by phone number
   */
  async findByPhone(phone) {
    const result = await query(
      'SELECT * FROM users WHERE phone = $1 LIMIT 1',
      [phone]
    );
    return result.rows[0] || null;
  },

  /**
   * Find user by ID
   */
  async findById(id) {
    const result = await query(
      'SELECT id, phone, name, address, role, authority_id, trust_score, report_count, verified_at, created_at FROM users WHERE id = $1 LIMIT 1',
      [id]
    );
    return result.rows[0] || null;
  },

  /**
   * Create a new citizen user
   */
  async create({ phone, name = null, role = 'citizen', authority_id = null }) {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO users (id, phone, name, role, authority_id, verified_at)
       VALUES ($1, $2, $3, $4, $5, datetime('now'))
       RETURNING id, phone, name, role, authority_id, trust_score, created_at`,
      [id, phone, name, role, authority_id]
    );
    return result.rows[0];
  },

  /**
   * Update last login timestamp
   */
  async touchLogin(id) {
    await query(
      `UPDATE users SET last_login_at = datetime('now') WHERE id = $1`,
      [id]
    );
  },

  /**
   * Increment report count
   */
  async incrementReportCount(id) {
    await query(
      'UPDATE users SET report_count = report_count + 1 WHERE id = $1',
      [id]
    );
  },

  /**
   * Adjust trust score (clamped 0–2)
   */
  async adjustTrustScore(id, delta) {
    await query(
      `UPDATE users
       SET trust_score = GREATEST(0, LEAST(2, trust_score + $1))
       WHERE id = $2`,
      [delta, id]
    );
  },
};

module.exports = UserModel;
