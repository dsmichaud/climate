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
assert.equal(plain('Lows ran about −14.9°F off from 2010-06-03 to 2010-06-26, 18.8 times the usual scatter.'), 'Lows ran about 14.9°F too low from Jun 3, 2010 to Jun 26, 2010.');
assert.equal(plain('Highs moved +4.4°F against nearby airports around December 1986 (3 of 3 agree).'), 'Highs shifted 4.4°F warmer against nearby airports around December 1986.');
const list = JSON.parse(fs.readFileSync(path.join(root, 'airports', 'index.json'), 'utf8')).stations;
const nightly = new Set(fs.readFileSync(path.join(root, 'stations.txt'), 'utf8').split('\n').map((l) => l.split('#')[0].trim().split(/\s+/)[0]).filter(Boolean));
for (const [id, a] of Object.entries(list)) {
  assert(/^[A-Z0-9]{4}$/.test(id) && !nightly.has(id), `${id} is in stations.txt too`);
  assert(a.meta.tz && a.iemId && a.years.length && /^(ok|part|low|short|shift|bad)$/.test(a.level) && /^\d+$/.test(a.v), id);
  assert(!a.compact || a.files.includes('history.bin.gz'), id);
  if (a.level !== 'ok') assert(a.notes.length, id);
}
assert(Object.keys(build([{ id: 'KAAA', result: 'Ready', notes: [], files: {}, updated: '2026-12-31T00:00Z', years: [] }]).stations).length === 1);
// The list's address must change with its contents: raise ?v= in index.html and sw.js, then this hash.
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const v = /airports\/index\.json\?v=(\d+)/.exec(page)[1];
assert(sw.includes(`./airports/index.json?v=${v}'`));
const hash = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'airports', 'index.json'))).digest('hex').slice(0, 12);
assert.equal(`${v} ${hash}`, '1 e5a852d80ac9');
console.log('PASS: stored airports.');
