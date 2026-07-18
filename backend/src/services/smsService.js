/**
 * SMS / Voice Service
 * Uses Twilio when credentials are set, otherwise mocks to console.
 */

function isMockMode() {
  return !process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN;
}

function getTwilioClient() {
  return require('twilio')(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );
}

/**
 * Send an SMS to a phone number
 */
exports.sendSms = async (to, body) => {
  if (isMockMode()) {
    console.log(`\n📲 [MOCK SMS] To: ${to}\n   "${body}"\n`);
    return { sid: 'MOCK_SID_' + Date.now() };
  }
  const client = getTwilioClient();
  const msg = await client.messages.create({
    body,
    from: process.env.TWILIO_PHONE_NUMBER,
    to,
  });
  return msg;
};

/**
 * Make an outbound voice call for emergency escalation
 */
exports.makeCall = async (to, twimlMessage) => {
  if (isMockMode()) {
    console.log(`\n📞 [MOCK CALL] To: ${to}\n   TwiML: "${twimlMessage}"\n`);
    return { sid: 'MOCK_CALL_' + Date.now(), status: 'queued' };
  }
  const client = getTwilioClient();
  const twiml = `<Response><Say language="en-IN">${twimlMessage}</Say></Response>`;
  const call = await client.calls.create({
    twiml,
    from: process.env.TWILIO_PHONE_NUMBER,
    to,
  });
  return call;
};

/**
 * Send emergency escalation notification to authority on-call staff
 */
exports.notifyAuthority = async (authority, report) => {
  if (!authority?.on_call_phone && !authority?.contact_phone) return;
  const category = report.ai_category || report.category || 'hazard';
  const severity = report.severity;
  const address  = report.location_address || 'unknown location';
  const gps = report.lat != null && report.lng != null ? `${report.lat}, ${report.lng}` : 'not provided';
  const mediaLinks = Array.isArray(report.media_urls)
    ? report.media_urls.map(item => item?.url || item).filter(Boolean)
    : [];
  const message  = `[CivicLens ALERT] ${String(severity || 'high').toUpperCase()} ${category} reported at ${address}. GPS: ${gps}. Report ID: ${String(report.id || '').slice(0,8)}. Media: ${mediaLinks.length ? mediaLinks.join(' | ') : 'none'}. Verify on your dashboard.`;
  const phone = authority.on_call_phone || authority.contact_phone;
  return exports.sendSms(phone, message);
};
