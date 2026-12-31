/* node fast/false-rain.cjs DIR > airports/false-rain.json, then run fast/airports-index.cjs again
   Finds rain at the stored airports that no airport nearby saw, as the station pages would show it: NOAA's daily total, else the
   sum of the hourly reports. DIR holds ID.bin.gz (history.bin.gz) and ID-ghcnd.csv.gz for the airports and their neighbors.
   A day counts as false when at least four airports within 75 miles reported and none had a tenth of it on that day or the days
   beside it, at 4 inches or more. Lake-effect snow can drop 2 inches on one airport alone (Buffalo, 2000-11-20). At 12 inches
   or more one dry neighbor is enough. Days of an inch or more with four times the wettest neighbor are doubtful;
   three of them within 45 days mean the gauge was broken, and everything from the first to the last is false. Lone doubtful days stay. */
const Q = require('../quality.js'), P = require('./pack.js'), z = require('zlib'), fs = require('fs'), path = require('path');
const MILES = 75, NEED = 4, ALONE = new Set(['KMWN', 'KACY', 'KLBE']);
// Mount Washington's summit is far wetter than any airport near it. Atlantic City's two storms (4.2 inches on 1959-05-29, 6.4 on
// 1966-08-23) are in NOAA's record and rain gauges by the shore caught part of them. Latrobe's doubtful days in January 2015 are small.
/** v: a day's rain here. near: the wettest of the three days at each neighbor. */
function judge(v, near) {
  if (near.length < (v >= 12 ? 1 : NEED) || !(v >= 1)) return 0;
  const most = Math.max(...near);
  if (v >= 4 && most <= v * .1) return 2;
  return v >= 4 * most + .5 ? 1 : 0;
}
/** days: [day number, 1 or 2] in order. Returns [first, last] spans. */
function spans(days) {
  const out = [], runs = [];
  for (const d of days) { const r = runs.at(-1); if (r && d[0] - r.at(-1)[0] <= 45) r.push(d); else runs.push([d]); }
  for (const r of runs) if (r.length >= 3) out.push([r[0][0], r.at(-1)[0], r.length]); else for (const d of r) if (d[1] === 2) out.push([d[0], d[0], 1]);
  return out;
}
module.exports = { judge, spans };
if (require.main === module) {
  const dir = process.argv[2], list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'airports', 'index.json'))).stations, at = JSON.parse(fs.readFileSync(path.join(dir, 'places.json')));
  const start = Date.UTC(1928, 0, 1) / 864e5, N = Date.UTC(new Date().getUTCFullYear(), 0, 1) / 864e5 - start, rain = {};
  for (const k of Object.keys(at)) {
    const v = new Float32Array(N).fill(NaN), pk = P.unpack(new Uint8Array(z.gunzipSync(fs.readFileSync(path.join(dir, k + '.bin.gz')))));
    for (const [name] of pk.parts) { const y = +name.slice(0, 4), g = Q.createGrid(y, y, 1, k); Q.ingestPacked(g, pk, name); Q.finalize(g); Q.qcGrid(g);
      const n = Math.round(Date.UTC(y + 1, 0, 1) / 864e5 - Date.UTC(y, 0, 1) / 864e5);
      for (let d = 0; d < n; d++) { let s = 0, c = 0; for (let h = d * 24 + 1; h <= d * 24 + 24; h++) if (g.P[h] === g.P[h]) { s += g.P[h]; c++; } const i = g.t0 + d - start; if ((c >= 18 || c && s >= 1) && i >= 0 && i < N) v[i] = s; } }
    const f = path.join(dir, k + '-ghcnd.csv.gz');
    if (fs.existsSync(f)) { const [head, ...rows] = z.gunzipSync(fs.readFileSync(f)).toString().split(/\r?\n/), p = head.split(',').indexOf('prcp');
      for (const l of rows) { const x = l.split(','), r = parseFloat(x[p]), i = Date.parse(x[0]) / 864e5 - start; if (r >= 0 && i >= 0 && i < N) v[i] = r; } }
    rain[k] = v;
  }
  const iso = (i) => new Date((i + start) * 864e5).toISOString().slice(0, 10), out = {};
  for (const k of Object.keys(list)) {
    if (!rain[k] || ALONE.has(k)) continue;
    const near = Object.keys(at).filter((j) => j !== k && Math.hypot((at[k][0] - at[j][0]) * 69, (at[k][1] - at[j][1]) * 69 * Math.cos(at[k][0] / 57.3)) <= MILES).map((j) => rain[j]);
    const days = [];
    for (let i = 1; i < N - 1; i++) { const v = rain[k][i]; if (!(v >= 1)) continue;
      const seen = near.filter((r) => r[i] === r[i]).map((r) => Math.max(r[i - 1] || 0, r[i], r[i + 1] || 0)), j = judge(v, seen); if (j) days.push([i, j]); }
    const s = spans(days);
    if (s.length) { out[k] = s.map(([a, b]) => [iso(a), iso(b)]);
      if (process.env.SHOW) for (const [a, b, c] of s) { let t = 0; for (let i = a; i <= b; i++) t += rain[k][i] || 0; console.error(k, iso(a), iso(b), c, t.toFixed(1), 'nbr', (near.map((r) => { let q = 0, n = 0; for (let i = a; i <= b; i++) if (r[i] === r[i]) { q += r[i]; n++; } return n > (b - a) * .8 ? q : NaN; }).filter((x) => x === x).sort((x, y) => x - y).map((x) => x.toFixed(1)).slice(-3).join('/'))); } }
  }
  console.log(`{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}`);
}
