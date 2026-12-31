// IEM answers these paths at iem.weather.im since Dec 31, 2026. The old address redirects without CORS, so browsers block it.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('moved IEM paths use the new address', () => {
  for (const f of ['index.html', 'live-stations.js', 'report-audit.js', 'cli-audit.cjs', 'refresh.py', 'stories/briefing.js', 'event-replay.js', 'nws-search.js'])
    assert.doesNotMatch(read(f), /(mesonet\.agron\.iastate\.edu|\{IEM\})\/(json|geojson|api\/1|cache)\//, f);
  for (const f of ['event-replay.js', 'nws-search.js']) assert.match(read(f), /\/\^\\\/json\\\/\/\.test\(path\)\?J:M/, f);
});

function regionDays(getText) {
  const s = read('index.html'), a = s.indexOf('  async function fetchRegionDays('), b = s.indexOf('  /* ---------- each neighbor', a);
  return new Function('getText', 'cacheGet', 'cachePut', 'KT', s.slice(a, b) + 'return fetchRegionDays')(getText, async () => null, async () => {}, 1.150779);
}
const stations = [{ net: 'NH_ASOS', sid: 'PSM' }, { net: 'ME_ASOS', sid: 'PWM' }];

test('a full outage is reported, not shown as a day without data', async () => {
  await assert.rejects(regionDays(async () => { throw new Error('down'); })(stations, ['2026-12-28']), /down/);
});
test('one missing network keeps the others', async () => {
  const get = async u => { if (/ME_ASOS/.test(u)) throw new Error('down'); return JSON.stringify({ data: [{ station: 'PSM', max_tmpf: 47.7, min_tmpf: 35, precip: 3.52, max_gust: 49 }] }); };
  const r = await regionDays(get)(stations, ['2026-12-28']);
  assert.equal(r[0].hi, 47.7); assert.equal(r[1].nDays, 0);
});
