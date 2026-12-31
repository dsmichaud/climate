/* Stored airports: labeled by what the checks found, and kept out of the nightly list that rankings and records use. */
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const { level, plain, build } = require('../fast/airports-index.cjs');
const s = (result, ...notes) => ({ result, notes });
assert.equal(level(s('Ready')), 'ok');
assert.equal(level(s('Partly checked', 'Rain could not be compared with nearby airports.')), 'part');
assert.equal(level(s('Settle first', 'The gauge caught far too much from May 2000 to June 2000: 50 in, where nearby airports suggest about 9.')), 'bad');
assert.equal(level(s('Settle first', 'Lows ran about −14.9°F off from 2010-06-03 to 2010-06-26, 18.8 times the usual scatter.')), 'bad');
assert.equal(level(s('Settle first', 'Lows ran about −6.1°F off from 2010-06-03 to 2010-06-26, 7 times the usual scatter.')), 'short');
assert.equal(level(s('Settle first', 'Highs moved +4.4°F against nearby airports around December 1986 (3 of 3 agree).')), 'shift');
assert.equal(level(s('Settle first', 'The gauge caught far too little from May 2000 to June 2000: 1 in, where nearby airports suggest about 9.')), 'low');
assert.deepEqual(plain('Lows ran about −14.9°F off from 2010-06-03 to 2010-06-26, 18.8 times the usual scatter.'), ['Jun 3 to Jun 26, 2010', 'Lows', '15°F too low']);
assert.deepEqual(plain('Highs moved +4.4°F against nearby airports around December 1986 (3 of 3 agree).'), ['From Dec 1986', 'Highs', '4°F warmer than before']);
const list = JSON.parse(fs.readFileSync(path.join(root, 'airports', 'index.json'), 'utf8')).stations;
const nightly = new Set(fs.readFileSync(path.join(root, 'stations.txt'), 'utf8').split('\n').map((l) => l.split('#')[0].trim().split(/\s+/)[0]).filter(Boolean));
for (const [id, a] of Object.entries(list)) {
  assert(/^[A-Z0-9]{4}$/.test(id) && !nightly.has(id), `${id} is in stations.txt too`);
  assert(a.meta.tz && a.iemId && a.years.length && /^(ok|part|low|short|shift|bad)$/.test(a.level) && /^\d+$/.test(a.v), id);
  assert(!a.compact || a.files.includes('history.bin.gz'), id);
  if (a.level !== 'ok') assert(a.notes.length, id);
  if (!/ok|part/.test(a.level)) assert(a.notes.every((x) => x.length === 3 && (x[0] || /could not be compared/.test(x[2]))), `${id}: a finding has no dates`);
}
assert(Object.keys(build([{ id: 'KAAA', result: 'Ready', notes: [], files: {}, updated: '2026-12-31T00:00Z', years: [] }]).stations).length === 1);
// Rain nobody nearby saw
const { judge, spans } = require('../fast/false-rain.cjs'), dry = [0, 0, .1, 0], wet = [2, 1, 3, 2];
assert.equal(judge(9, dry), 2); assert.equal(judge(9, wet), 0); assert.equal(judge(9, dry.slice(1)), 0, 'too few neighbors');
assert.equal(judge(29, [0]), 2); assert.equal(judge(2.3, dry), 1, 'lake-effect snow on one airport is only doubtful');
assert.deepEqual(spans([[10, 1], [400, 2], [800, 1], [830, 1], [860, 2]]), [[400, 400, 1], [800, 860, 3]]);
{ // hidden from the hourly record and from NOAA's daily totals, and nothing beside it
  const Q = require('../quality.js'), g = Q.createGrid(2021, 2021, 0, 'KZZZ'), at = (m, d) => Q.dayIndex(g, 2021, m, d) * 24 + 5;
  g.P[at(3, 1)] = 5; g.P[at(3, 2)] = .5; for (const h of [at(3, 1), at(3, 2)]) { g.T[h] = 50; g.dist[h] = 7; }
  g.falseRain = [['2021-04-01', '2021-04-01']]; g.noaaSkip = [['2021-04-02', '2021-04-02', ['tmax']]];
  g.officialDaily = new Map([['2021-04-01', { prcp: 29, tmax: 50 }], ['2021-04-02', { prcp: .5, tmax: 51 }]]);
  Q.finalize(g); const f = Q.qcGrid(g);
  assert(Number.isNaN(g.P[at(3, 1)])); assert.equal(g.P[at(3, 2)], .5); assert(f.some((x) => /more rain/.test(x.reason)));
  assert(Number.isNaN(g.officialDaily.get('2021-04-01').prcp)); assert.equal(g.officialDaily.get('2021-04-01').tmax, 50);
  assert.equal(g.officialDaily.get('2021-04-02').prcp, .5); assert(Number.isNaN(g.officialDaily.get('2021-04-02').tmax));
}
// The list's address must change with its contents: raise ?v= in index.html and sw.js, then this hash.
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const v = /airports\/index\.json\?v=(\d+)/.exec(page)[1];
assert(sw.includes(`./airports/index.json?v=${v}'`));
const hash = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'airports', 'index.json'))).digest('hex').slice(0, 12);
assert.equal(`${v} ${hash}`, '5 f906082110ef');
// The files come from Cloudflare, not from copies in the site, which has a size limit.
assert.match(page, /AIRPORT_FILES = 'https:\/\/airports\.[a-z0-9-]+\.workers\.dev\/stations\/'/);
assert(!fs.readFileSync(path.join(root, '.github', 'workflows', 'refresh.yml'), 'utf8').includes('fast/airports.py'));
// Findings stay on the Data quality page and in the data confidence pop-up: no banner, and no list on the home page.
assert(!/check-note|airList|airportSection/.test(page));
console.log('PASS: stored airports.');
