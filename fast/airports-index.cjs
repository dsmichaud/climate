/* node fast/airports-index.cjs STATUS.json > airports/index.json
   STATUS.json: the status.json files of the storage bucket in one list (storage-report.yml prints them).
   The result lists airports whose stored records the station pages use. They are not in stations.txt, so rankings, record
   lists and the nightly steps never see them. Their data files are copied from the bucket to site/airports/ when the site is built. */
const fs = require('fs');
/** How serious the entry check's findings are: ok, part, low, short, shift or bad. */
function level(s) {
  if (s.result === 'Ready') return 'ok';
  if (s.result === 'Partly checked') return 'part';
  if (s.result !== 'Settle first') return 'part';
  const off = (n) => +(/^(?:Highs|Lows) ran about [+−-]([\d.]+)°F/.exec(n)?.[1] || 0);
  if (s.notes.some((n) => /far too much|^Very wet days/.test(n) || off(n) >= 10)) return 'bad';
  if (s.notes.some((n) => / moved |NOAA’s|NOAA's/.test(n))) return 'shift';
  return s.notes.some(off) ? 'short' : 'low';
}
const M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const day = (s) => { const [y, m, d] = s.split('-'); return `${M[m - 1]} ${+d}, ${y}`; }, mon = (s) => s.replace(/^([A-Z][a-z]{2})[a-z]*/, '$1');
/** A finding as [when, what, finding] for the Data quality page. */
function plain(n) {
  const what = { Highs: 'Highs', Lows: 'Lows' }, size = (v, up) => `${(+v).toFixed(0)}°F ${up}`; let m;
  if ((m = /^(Highs|Lows) ran about ([+−-])([\d.]+)°F off from (\S+) to ([\d-]+)/.exec(n))) return [`${m[4].slice(0, 4) === m[5].slice(0, 4) ? day(m[4]).slice(0, -6) : day(m[4])} to ${day(m[5])}`, what[m[1]], size(m[3], m[2] === '+' ? 'too high' : 'too low')];
  if ((m = /^(Highs|Lows) moved ([+−-])([\d.]+)°F against nearby airports around (\w+ \d+)/.exec(n))) return [`From ${mon(m[4])}`, what[m[1]], `${size(m[3], m[2] === '+' ? 'warmer' : 'cooler')} than before`];
  if ((m = /^(Highs|Lows) are often .*?record: (.*)\.$/.exec(n))) return [m[2].replace(/ \([^)]*\)/g, ''), what[m[1]], 'Often 5°F or more from NOAA’s daily record'];
  if ((m = /^The gauge caught far too (little|much) from (\w+ \d+) to (\w+ \d+): ([\d.]+) in, .*?about ([\d.]+?)\.?$/.exec(n))) return [`${mon(m[2])} to ${mon(m[3])}`, 'Rain', `${m[4]} in, nearby about ${m[5]}`];
  if ((m = /^Very wet days .*?: (.*)\.$/.exec(n))) return [m[1].replace(/, /g, '; ').replace(/\d{4}-\d\d-\d\d/g, day), 'Rain', 'Dry at every airport nearby'];
  return ['', '', n];
}
/* NOAA daily values that the station pages skip, checked month by month against the airport's own summary. Both airports' highs
   match it best moved back a day, while lows match on the day: the mark of a reading taken in the morning. */
const SKIP = {
  KBGR: [['1995-03-20', '1999-06-30', ['tmax', 'tmin']], ['1998-04-01', '1999-06-30', ['prcp']]],
  KHFD: [['1995-01-01', '1999-06-30', ['tmax']], ['1998-04-01', '1999-06-30', ['prcp']]] };
function build(list, rain = {}) {
  const stations = {};
  for (const s of [...list].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    stations[s.id] = { meta: s.meta, iemId: s.iemId, years: s.years, emptyYears: s.emptyYears, compact: s.compact || null, level: level(s),
      ...(rain[s.id] ? { falseRain: rain[s.id] } : {}), ...(SKIP[s.id] ? { noaaSkip: SKIP[s.id] } : {}),
      notes: s.notes.map(plain), v: s.updated.replace(/\D/g, ''), files: ['daily.csv.gz', 'ghcnd.csv.gz', 'extrema24.json', 'history.bin.gz'].filter((f) => s.files[f]) };
  }
  return { stations };
}
module.exports = { build, level, plain };
if (require.main === module) {
  const out = build(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', 'airports', 'false-rain.json'), 'utf8')));
  console.log(`{"stations":{\n${Object.entries(out.stations).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}}`);
}
