const test = require('node:test'), assert = require('node:assert');
const { buildLead } = require('./api/lead.js');
const base = { first_name: 'Maria', last_name: 'Santos', email: 'MARIA@example.com', topic: 'I already filed' };
test('valid lead without phone: no sms consent', () => {
  const l = buildLead({ ...base, sms_service: true, sms_marketing: true });
  assert.equal(l.sms_service_consent, 'no'); assert.equal(l.sms_marketing_consent, 'no'); assert.equal(l.email, 'maria@example.com');
});
test('phone + boxes ticked', () => {
  const l = buildLead({ ...base, phone: '619 555 0100', sms_service: true });
  assert.equal(l.phone, '+16195550100'); assert.equal(l.sms_service_consent, 'yes'); assert.equal(l.sms_marketing_consent, 'no');
});
test('no boxes ticked -> no consent', () => {
  assert.equal(buildLead({ ...base, phone: '6195550100' }).sms_service_consent, 'no');
});
test('bad topic or email rejected', () => {
  assert.equal(buildLead({ ...base, topic: 'x' }), null);
  assert.equal(buildLead({ ...base, email: 'nope' }), null);
});
