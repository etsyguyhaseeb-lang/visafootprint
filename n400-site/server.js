// Host for n400.visafootprint.com on Railway (or any Node 18+ host).
// Serves the static pages and the /api/lead relay to GoHighLevel.
const path = require('path');
const express = require('express');
const lead = require('./api/lead.js');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));

// Tiny in-memory rate limit for /api/lead: 10 requests / 10 min / IP.
const hits = new Map();
function limit(req, res, next) {
  const ip = req.ip, now = Date.now(), win = 10 * 60 * 1000;
  const arr = (hits.get(ip) || []).filter((t) => now - t < win);
  arr.push(now); hits.set(ip, arr);
  if (arr.length > 10) return res.status(429).json({ ok: false });
  next();
}
setInterval(() => hits.clear(), 60 * 60 * 1000).unref();

app.post('/api/lead', limit, lead);
app.get('/health', (_req, res) => res.json({ ok: true }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use('/node_modules', (_req, res) => res.status(404).end());
// Never serve server code, package files or docs
for (const f of ['/server.js', '/package.json', '/package-lock.json', '/SETUP.md', '/api/lead.js', '/lead.test.js', '/railway.json']) {
  app.get(f, (_req, res) => res.status(404).end());
}

app.use(express.static(__dirname, { extensions: ['html'], index: 'index.html', dotfiles: 'ignore' }));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log('n400 site listening on', port));
