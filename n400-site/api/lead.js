// Passes contact form leads to a GoHighLevel inbound webhook.
// Runs as a Vercel function, or in Express with express.json(): app.post('/api/lead', handler)
// Set GHL_WEBHOOK_URL in the server environment. Never put it in the page.
const TOPICS = ["I'm getting ready to file", 'I have a question or complication', 'I already filed', 'Just send me N-400 updates'];
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://n400.visafootprint.com').split(',').map((s) => s.trim());
const clean = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '');

function toE164(v) {
  const raw = clean(v, 30), d = raw.replace(/\D/g, '');
  if (!d) return '';
  if (raw.startsWith('+')) return d.length >= 8 && d.length <= 15 ? '+' + d : null;
  if (d.length === 10) return '+1' + d;
  if (d.length === 11 && d[0] === '1') return '+' + d;
  return d.length >= 8 && d.length <= 15 ? d : null; // other country, code unknown
}

function buildLead(b, now = new Date()) {
  const lead = { first_name: clean(b.first_name, 80), last_name: clean(b.last_name, 80), email: clean(b.email, 160).toLowerCase(), phone: toE164(b.phone), topic: TOPICS.includes(b.topic) ? b.topic : '' };
  if (!lead.first_name || !lead.last_name || !lead.topic || lead.phone === null || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) return null;
  const yes = (k) => (b[k] === true && lead.phone ? 'yes' : 'no'), s = b.source && typeof b.source === 'object' ? b.source : {};
  lead.sms_service_consent = yes('sms_service');
  lead.sms_marketing_consent = yes('sms_marketing');
  lead.consent_version = 'n400-2026-12-20';
  lead.submitted_at = now.toISOString();
  lead.lead_source = 'N-400 list';
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) lead[k] = clean(s[k], 120);
  return lead;
}

async function handler(req, res) {
  const send = (code, ok) => { res.setHeader('Cache-Control', 'no-store'); res.status(code).json({ ok }); };
  if (req.method !== 'POST') return send(405, false);
  if (!ORIGINS.includes(req.headers.origin)) return send(403, false);
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { return send(400, false); } }
  if (!b || typeof b !== 'object') return send(400, false);
  if (b.website) return send(200, true); // hidden field filled in: a bot
  const lead = buildLead(b);
  if (!lead) return send(400, false);
  const url = process.env.GHL_WEBHOOK_URL;
  if (!url) { console.error('GHL_WEBHOOK_URL is not set'); return send(503, false); }
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead), signal: AbortSignal.timeout(10000) });
    if (!r.ok) { console.error('GHL returned', r.status); return send(502, false); }
    return send(200, true);
  } catch (e) { console.error('GHL request failed:', e.name); return send(502, false); }
}
module.exports = handler;
module.exports.buildLead = buildLead;
