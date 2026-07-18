/**
 * Escalation Service
 * Triggers SMS/call to citizen and authority for high/critical severity reports.
 * Records escalation in the database.
 */

const { query } = require('../config/database');
const smsService = require('./smsService');

const ESCALATION_MSG_CITIZEN = (category, address) =>
  `CivicLens: Your ${category || 'hazard'} report at ${address || 'your location'} has been received and marked HIGH PRIORITY. Authorities have been notified. Stay safe. Reply STOP to opt out.`;

const ESCALATION_CALL_CITIZEN = (category) =>
  `Hello. This is CivicLens. Your emergency report about a ${category || 'hazard'} has been received. Help is being dispatched. Please stay at a safe distance. Thank you.`;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function appendAuditEvent(escalationId, event, details = {}) {
  if (!escalationId) return;
  const row = await query(`SELECT audit_log FROM escalation_calls WHERE id = $1`, [escalationId]);
  const auditLog = (() => {
    try {
      return JSON.parse(row.rows?.[0]?.audit_log || '[]');
    } catch {
      return [];
    }
  })();
  auditLog.push({ event, timestamp: new Date().toISOString(), details });
  await query(`UPDATE escalation_calls SET audit_log = $1 WHERE id = $2`, [JSON.stringify(auditLog), escalationId]);
}

function buildMediaSummary(report) {
  const items = Array.isArray(report.media_urls)
    ? report.media_urls
    : (typeof report.media_urls === 'string' ? JSON.parse(report.media_urls || '[]') : []);
  return items
    .map(item => item?.url || item)
    .filter(Boolean);
}

function buildAuthorityMessage(authority, report) {
  const category = report.ai_category || report.category || 'hazard';
  const severity = (report.severity || 'high').toUpperCase();
  const address = report.location_address || 'unknown location';
  const gps = report.lat != null && report.lng != null ? `${report.lat}, ${report.lng}` : 'not provided';
  const media = buildMediaSummary(report);
  return `[CivicLens ALERT] ${severity} ${category} reported at ${address}. GPS: ${gps}. Report ID: ${String(report.id || '').slice(0, 8)}. Media: ${media.length ? media.join(' | ') : 'none'}. Verify on your dashboard.`;
}

function buildBackupAuthorityMessage(authority, report) {
  const category = report.ai_category || report.category || 'hazard';
  const severity = (report.severity || 'high').toUpperCase();
  const address = report.location_address || 'unknown location';
  return `[CivicLens BACKUP] ${severity} ${category} still needs attention at ${address}. No acknowledgment was received within ${process.env.ESCALATION_ACK_TIMEOUT_MS ? `${Number(process.env.ESCALATION_ACK_TIMEOUT_MS) / 60000} mins` : '5 mins'}. Please verify immediately.`;
}

/**
 * Escalate a high or critical severity report
 */
exports.escalate = async (report, { user, authority, io } = {}) => {
  try {
    const { id: reportId, severity, ai_category, location_address } = report;

    // ── 1. Log escalation intent ─────────────────────────
    const logResult = await query(
      `INSERT INTO escalation_calls (report_id, call_status, audit_log)
       VALUES ($1, 'initiated', $2) RETURNING id`,
      [reportId, '[]']
    );
    const escalationId = logResult.rows[0].id;

    await appendAuditEvent(escalationId, 'escalation_started', {
      severity,
      category: ai_category,
      location: location_address,
    });

    // ── 2. Notify the reporting citizen ──────────────────
    if (user?.phone) {
      let callAttempted = false;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          callAttempted = true;
          const callResult = await smsService.makeCall(
            user.phone,
            ESCALATION_CALL_CITIZEN(ai_category)
          );
          await query(
            `UPDATE escalation_calls SET call_status = 'answered', twilio_sid = $1 WHERE id = $2`,
            [callResult.sid || 'MOCK', escalationId]
          );
          await appendAuditEvent(escalationId, 'citizen_call_initiated', {
            attempt,
            sid: callResult.sid || 'MOCK',
            status: callResult.status || 'queued',
          });
          break;
        } catch (e) {
          if (attempt === 1) {
            await appendAuditEvent(escalationId, 'citizen_call_retry_scheduled', {
              error: e.message,
            });
            const retryDelayMs = parseInt(process.env.ESCALATION_RETRY_DELAY_MS || '30000', 10);
            await delay(retryDelayMs);
            continue;
          }
          console.warn('[Escalation] Citizen contact failed:', e.message);
          await query(
            `UPDATE escalation_calls SET call_status = 'no_answer' WHERE id = $1`,
            [escalationId]
          );
          await appendAuditEvent(escalationId, 'citizen_call_failed', { error: e.message });
        }
      }

      if (!callAttempted) {
        await query(
          `UPDATE escalation_calls SET call_status = 'no_answer' WHERE id = $1`,
          [escalationId]
        );
      }
    }

    // ── 3. Notify authority on-call staff ─────────────────
    if (authority) {
      try {
        await smsService.notifyAuthority(authority, report).catch(console.warn);
        await appendAuditEvent(escalationId, 'authority_notified', {
          authority_id: authority.id,
          phone: authority.on_call_phone || authority.contact_phone || null,
        });
      } catch (e) {
        await appendAuditEvent(escalationId, 'authority_notification_failed', {
          error: e.message,
        });
      }
    }

    // ── 4. Emit real-time alert to authority dashboard ────
    if (io && authority?.id) {
      io.to(`authority:${authority.id}`).emit('critical_alert', {
        reportId,
        severity,
        category: ai_category,
        location: location_address,
        timestamp: new Date().toISOString(),
      });
    }

    if (authority) {
      const ackTimeoutMs = parseInt(process.env.ESCALATION_ACK_TIMEOUT_MS || '300000', 10);
      setTimeout(async () => {
        try {
          const statusRow = await query(`SELECT status FROM reports WHERE id = $1`, [reportId]);
          const currentStatus = statusRow.rows?.[0]?.status;
          const acknowledged = ['received', 'in_progress', 'resolved'].includes(currentStatus);

          if (acknowledged) {
            await query(`UPDATE escalation_calls SET call_status = 'verified' WHERE id = $1`, [escalationId]);
            await appendAuditEvent(escalationId, 'acknowledged', { status: currentStatus });
          } else {
            const backupPhone = authority.contact_phone || authority.on_call_phone || null;
            if (backupPhone) {
              await smsService.sendSms(backupPhone, buildBackupAuthorityMessage(authority, report));
              await query(`UPDATE escalation_calls SET call_status = 'backup_notified' WHERE id = $1`, [escalationId]);
              await appendAuditEvent(escalationId, 'backup_authority_notified', { phone: backupPhone });
            }
          }
        } catch (err) {
          console.warn('[Escalation] Backup fallback failed:', err.message);
        }
      }, ackTimeoutMs);
    }

    console.log(`[Escalation] Report ${reportId} escalated (${severity})`);
  } catch (err) {
    console.error('[Escalation] Error:', err.message);
  }
};
