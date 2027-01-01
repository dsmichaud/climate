/* The Worker that hands out airport files: only the listed files, only reading, readable from the site. */
const assert = require('assert'), path = require('path');
(async () => {
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'index.js'), 'utf8');
  const w = (await import('data:text/javascript,' + encodeURIComponent(src))).default, asked = [];
  const file = { httpEtag: '"a"', size: 3 }, BUCKET = { head: async (k) => (asked.push(k), file), get: async (k, o) => (asked.push(k), o.onlyIf.get('if-none-match') === '"a"' ? file : { ...file, body: 'abc' }) };
  const go = (p, o) => w.fetch(new Request('https://x.dev' + p, o), { BUCKET });
  let r = await go('/stations/KBGR/history.bin.gz?v=1');
  assert.equal(r.status, 200); assert.equal(await r.text(), 'abc'); assert.equal(r.headers.get('access-control-allow-origin'), '*'); assert.match(r.headers.get('cache-control'), /immutable/);
  assert.equal(r.headers.get('content-encoding'), null);   // the page unzips it
  assert.equal((await go('/stations/KBGR/history.bin.gz', { headers: { 'If-None-Match': '"a"' } })).status, 304);
  assert.equal((await go('/stations/KBGR/daily.csv.gz', { method: 'HEAD' })).status, 200);
  for (const p of ['/canada/index.json', '/canada/CYYZ.json.gz?v=1', '/snow/index.json']) assert.equal((await go(p)).status, 200, p);
  const n = asked.length;
  for (const p of ['/', '/stations/KBGR/status.json', '/probe.bin', '/stations/../probe.bin', '/stations/KBGR/', '/stations/kbgr/daily.csv.gz', '/canada/report.json', '/canada/state/state.tar', '/canada/gauges/6158355.npz']) assert.equal((await go(p)).status, 404, p);
  assert.equal((await go('/stations/KBGR/daily.csv.gz', { method: 'PUT', body: 'x' })).status, 405);
  assert.equal(asked.length, n);
  BUCKET.get = async () => null; assert.equal((await go('/stations/KZZZ/daily.csv.gz')).status, 404);
  console.log('PASS: airport file Worker.');
})();
