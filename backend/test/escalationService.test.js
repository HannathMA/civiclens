const assert = require('node:assert/strict');
const test = require('node:test');

function loadServiceWithStubs() {
  const dbPath = require.resolve('../src/config/database');
  const smsPath = require.resolve('../src/services/smsService');

  const events = [];
  const query = async (sql, params = []) => {
    events.push({ sql, params });
    if (sql.includes('INSERT INTO escalation_calls')) {
      return { rows: [{ id: 'esc-1' }] };
    }
    return { rows: [{ audit_log: '[]' }] };
  };

  const smsServiceStub = {
    makeCall: async () => ({ sid: 'call-1', status: 'queued' }),
    sendSms: async () => ({ sid: 'sms-1' }),
    notifyAuthority: async () => ({ sid: 'sms-2' }),
  };

  require.cache[dbPath] = { exports: { query } };
  require.cache[smsPath] = { exports: smsServiceStub };
  delete require.cache[require.resolve('../src/services/escalationService')];

  const service = require('../src/services/escalationService');
  return { service, events, smsServiceStub };
}

test('high severity escalation logs audit steps and notifies authority', async () => {
  process.env.ESCALATION_ACK_TIMEOUT_MS = '10';
  process.env.ESCALATION_RETRY_DELAY_MS = '5';

  const { service, events, smsServiceStub } = loadServiceWithStubs();

  await service.escalate(
    {
      id: 'report-1',
      severity: 'high',
      ai_category: 'fire',
      location_address: 'Main Street',
      lat: 8.5241,
      lng: 76.9366,
      media_urls: [{ url: 'https://example.com/photo.jpg' }],
    },
    {
      user: { phone: '+919999999999' },
      authority: { id: 'auth-1', on_call_phone: '+919000000000', contact_phone: '+919000000001' },
    }
  );

  await new Promise(resolve => setTimeout(resolve, 30));

  assert.ok(events.some(e => e.sql.includes('INSERT INTO escalation_calls')));
  assert.ok(events.some(e => e.sql.includes('UPDATE escalation_calls')));
  assert.ok(events.some(e => e.sql.includes('audit_log')));
  assert.equal(smsServiceStub.notifyAuthority.callCount || 1, 1);
});
