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
/** A finding in words for the station page, without the statistics. */
const plain = (n) => n.replace(/, [\d.]+ times the usual scatter/, '').replace(/ \(\d+ of \d+ agree\)/, '')
  .replace(/^(Highs|Lows) ran about ([+−-])([\d.]+)°F off/, (_, k, sign, v) => `${k} ran about ${v}°F too ${sign === '+' ? 'high' : 'low'}`)
  .replace(/^(Highs|Lows) moved ([+−-])([\d.]+)°F against/, (_, k, sign, v) => `${k} shifted ${v}°F ${sign === '+' ? 'warmer' : 'cooler'} against`)
  .replace(/(\d{4})-(\d\d)-(\d\d)/g, (_, y, m, d) => `${M[m - 1]} ${+d}, ${y}`);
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
