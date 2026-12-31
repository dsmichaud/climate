/* The hourly grid and its quality rules: how a report becomes an hourly value, and which values are set aside.
   This is the only copy. The page (index.html) and the nightly build (hourly.cjs) both use it, so a reading hidden
   on a station page is also missing from Events, Hourly climate, Comfort and the other pages built each night.
   How to change a rule: quality.md. Tests: tests/test-quality.cjs, test-false-readings.cjs, test-month-page.cjs, test-events-page.cjs. */
(function(root,factory){
  const node=typeof module==='object'&&module.exports,api=factory(node?require('./filled-reports.js'):root.FilledReports);
  if(node)module.exports=api;else root.Quality=api;
})(typeof globalThis==='object'?globalThis:this,function(FilledReports){
  'use strict';
  const CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
  const doyOf = (m0, dom) => (m0 === 1 && dom === 29 ? 58 : CUM[m0] + dom - 1); // Feb 29 joins Feb 28
  const nanArr = (n) => { const a = new Float32Array(n); a.fill(NaN); return a; };

  /* ---------- hourly grid ---------- */
  /** An empty grid. The station ID picks the rules that differ by station (qcGrid) and the polar limits. */
  function createGrid(y0, y1, extraDays = 0, icao) {
    const t0 = Math.round(Date.UTC(y0, 0, 1) / 864e5), nDays = Math.round(Date.UTC(y1 + 1, 0, 1) / 864e5) - t0 + extraDays, nH = nDays * 24;
    const g = {
      y0, y1, t0, nDays, nH,
      T: nanArr(nH), Td: nanArr(nH), W: nanArr(nH), D: nanArr(nH), G: nanArr(nH), P: nanArr(nH), C: nanArr(nH), ceil: nanArr(nH),
      A: nanArr(nH), SLP: nanArr(nH), V: nanArr(nH), PK: nanArr(nH), IA: nanArr(nH),
      wx: new Int8Array(nH).fill(-1), wxs: new Array(nH), dist: new Uint8Array(nH).fill(255),
      dayY: new Int16Array(nDays), dayM: new Int8Array(nDays), dayD: new Int8Array(nDays), dayDoy: new Int16Array(nDays), nObs: 0
    };
    for (let i = 0; i < nDays; i++) {
      const dt = new Date((t0 + i) * 864e5);
      g.dayY[i] = dt.getUTCFullYear(); g.dayM[i] = dt.getUTCMonth(); g.dayD[i] = dt.getUTCDate();
      g.dayDoy[i] = doyOf(g.dayM[i], g.dayD[i]);
    }
    if (icao) { g.icao = icao; g.polar = icao === 'NZSP'; }
    return g;
  }
  const dayIndex = (g, y, m0, d) => Math.round(Date.UTC(y, m0, d) / 864e5) - g.t0;

  /* METAR helpers */
  const SKY = { CLR: 0, SKC: 0, NSC: 0, NCD: 0, CAVOK: 0, FEW: 1, SCT: 2, BKN: 3, OVC: 4, VV: 4 };
  /** Returns [category, ceiling ft]. Ceiling is Infinity when cover is known but no layer is broken or worse. */
  function sky(covers, heights) {
    let best = -1, ceil = Infinity;
    for (let k = 0; k < covers.length; k++) {
      const s = (covers[k] || '').trim(), v = SKY[s];
      if (v === undefined) continue;
      if (v > best) best = v;
      if (v >= 3) { const h = +heights[k]; if (isFinite(h) && h < ceil) ceil = h; }
    }
    return best < 0 ? [NaN, NaN] : [best, ceil];
  }
  /** Classify present weather: -1 unknown, 0 no precipitation, 1 liquid, 2 frozen, 3 both. */
  function wxClass(s) {
    if (!s || s === 'M') return -1;
    const t = s.replace(/(BL|DR)(SN|DU|SA)/g, '').replace(/VC\w+/g, '');
    const frozen = /SN|SG|PL|IP|GS|IC/.test(t), liquid = /RA|DZ/.test(t);
    if (frozen && liquid) return 3; if (frozen) return 2; if (liquid) return 1;
    if (/UP/.test(t)) return -1;
    return 0;
  }
  const num = (s) => { if (s === undefined) return NaN; s = String(s).trim(); if (s === '' || s === 'M' || s === 'null' || s === 'None' || s === 'T') return NaN; const v = +s; return isFinite(v) ? v : NaN; };
  const numT = (s) => (String(s).trim() === 'T' ? 0.0001 : num(s)); // trace counts as a token amount

  /** Parse an IEM asos.py CSV chunk into the grid (nearest-to-the-hour observation per hour). */
  function ingestIEM(g, text) {
    const lines = text.split('\n'); let header = null, n = 0;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li]; if (!line || line[0] === '#') continue;
      const f = line.split(',');
      if (!header) { header = {}; f.forEach((k, i) => (header[k.trim()] = i)); continue; }
      const v = f[header.valid]; if (!v || v.length < 16) continue;
      const y = +v.slice(0, 4), mo = +v.slice(5, 7) - 1, d = +v.slice(8, 10), H = +v.slice(11, 13), Mi = +v.slice(14, 16);
      const di = dayIndex(g, y, mo, d); if (di < 0 || di >= g.nDays) continue;
      const h = di * 24 + H + (Mi >= 30 ? 1 : 0); if (h < 0 || h >= g.nH) continue;
      const dist = Mi >= 30 ? 60 - Mi : Mi;
      if (dist >= g.dist[h]) continue;
      g.dist[h] = dist; n++;
      g.T[h] = num(f[header.tmpf]); g.Td[h] = num(f[header.dwpf]);
      if(header.metar!=null&&f[header.metar]&&globalThis.StationLive?.rawF){
        if(isNaN(g.T[h]))g.T[h]=globalThis.StationLive.rawF(f[header.metar]);
        if(isNaN(g.Td[h]))g.Td[h]=globalThis.StationLive.rawF(f[header.metar],1);
      }
      const kt = num(f[header.sknt]); g.W[h] = isNaN(kt) ? NaN : kt * 1.150779;
      g.D[h] = num(f[header.drct]);
      const gk = num(f[header.gust]); g.G[h] = isNaN(gk) ? NaN : gk * 1.150779;
      const [cat, ceil] = sky([f[header.skyc1], f[header.skyc2], f[header.skyc3], f[header.skyc4]],
        [f[header.skyl1], f[header.skyl2], f[header.skyl3], f[header.skyl4]]);
      g.C[h] = cat; g.ceil[h] = ceil;
      g.P[h] = num(f[header.p01i]);
      const w = (f[header.wxcodes] || '').trim();
      g.wx[h] = wxClass(w); g.wxs[h] = w && w !== 'M' ? w : undefined;
      if (header.alti !== undefined) g.A[h] = num(f[header.alti]);
      if (header.mslp !== undefined) g.SLP[h] = num(f[header.mslp]);
      if (header.vsby !== undefined) g.V[h] = num(f[header.vsby]);
      if (header.peak_wind_gust !== undefined) { const pk = num(f[header.peak_wind_gust]); g.PK[h] = isNaN(pk) ? NaN : pk * 1.150779; }
      if (header.ice_accretion_1hr !== undefined) g.IA[h] = numT(f[header.ice_accretion_1hr]);
    }
    g.nObs += n; return n;
  }

  /** The same as ingestIEM for one year of a compact file (fast/pack.js), without rebuilding its text. Each different
      value is read once, so a long record is ready several times sooner. tests/test-fast-pack.cjs holds the two to the
      same answer. Returns null for a file it cannot read this way. */
  function ingestPacked(g, pack, name) {
    let from = 0, count = -1;
    for (const [p, k] of pack.parts) { if (p === name) { count = k; break; } from += k; }
    if (count < 0) return null;
    const cols = {}; for (const c of pack.cols) cols[c.name.trim()] = c;
    const need = ['valid', 'tmpf', 'dwpf', 'drct', 'sknt', 'gust', 'skyc1', 'skyc2', 'skyc3', 'skyc4', 'skyl1', 'skyl2', 'skyl3', 'skyl4', 'p01i', 'wxcodes'];
    if (cols.metar || need.some((k) => !cols[k] || (cols[k].kind === 't') !== (k === 'valid') || cols[k].kind === 'd')) return null;
    const read = (k, f) => { const c = cols[k]; if (!c) return null; if (c.kind !== 'v') throw Error(`${k} is not a list`); const t = (c[f.name] ||= c.list.map(f)); return (i) => t[c.values[i]]; };
    const knots = (s) => { const v = num(s); return isNaN(v) ? NaN : v * 1.150779; }, word = (s) => (s || '').trim(), text = (s) => s;
    const T = read('tmpf', num), Td = read('dwpf', num), W = read('sknt', knots), D = read('drct', num), G = read('gust', knots), P = read('p01i', num),
      wx = read('wxcodes', word), wc = read('wxcodes', wxOf), c = [1, 2, 3, 4].map((k) => read('skyc' + k, text)), l = [1, 2, 3, 4].map((k) => read('skyl' + k, text)),
      A = read('alti', num), SLP = read('mslp', num), V = read('vsby', num), PK = read('peak_wind_gust', knots), IA = read('ice_accretion_1hr', numT);
    const at = cols.valid.values; let n = 0;
    for (let i = from; i < from + count; i++) {
      const day = Math.floor(at[i] / 1440), min = at[i] - day * 1440, di = day - g.t0; if (di < 0 || di >= g.nDays) continue;
      const H = Math.floor(min / 60), Mi = min % 60, h = di * 24 + H + (Mi >= 30 ? 1 : 0); if (h >= g.nH) continue;
      const dist = Mi >= 30 ? 60 - Mi : Mi;
      if (dist >= g.dist[h]) continue;
      g.dist[h] = dist; n++;
      g.T[h] = T(i); g.Td[h] = Td(i); g.W[h] = W(i); g.D[h] = D(i); g.G[h] = G(i); g.P[h] = P(i);
      const [cat, ceil] = sky([c[0](i), c[1](i), c[2](i), c[3](i)], [l[0](i), l[1](i), l[2](i), l[3](i)]);
      g.C[h] = cat; g.ceil[h] = ceil;
      const w = wx(i); g.wx[h] = wc(i); g.wxs[h] = w && w !== 'M' ? w : undefined;
      if (A) g.A[h] = A(i); if (SLP) g.SLP[h] = SLP(i); if (V) g.V[h] = V(i); if (PK) g.PK[h] = PK(i); if (IA) g.IA[h] = IA(i);
    }
    g.nObs += n; return n;
  }
  const wxOf = (s) => wxClass((s || '').trim());

  /** After ingestion: quality checks, precipitation semantics, derived hourly fields. */
  function finalize(g) {
    for (let h = 0; h < g.nH; h++) {
      if (!((g.polar?g.T[h]>=-130:g.T[h]>-80) && g.T[h] < 135)) g.T[h] = NaN;
      if (!(g.Td[h] > (g.polar?-151:-90) && g.Td[h] <= (isNaN(g.T[h]) ? 100 : g.T[h] + 1.5))) g.Td[h] = NaN;
      if (!(g.W[h] >= 0 && g.W[h] < 160)) g.W[h] = NaN;
      if (!(g.G[h] >= 0 && g.G[h] < 220)) g.G[h] = NaN;
      if (!(g.D[h] >= 0 && g.D[h] <= 360)) g.D[h] = NaN;
      if (!(g.P[h] >= 0 && g.P[h] < 8)) g.P[h] = NaN;
      if (!(g.A[h] > 27 && g.A[h] < 32)) g.A[h] = NaN;
      if (!(g.SLP[h] > 900 && g.SLP[h] < 1090)) g.SLP[h] = NaN;
      if (!(g.V[h] >= 0 && g.V[h] <= 100)) g.V[h] = NaN;
      if (!(g.PK[h] >= 0 && g.PK[h] < 260)) g.PK[h] = NaN;
      if (!(g.IA[h] >= 0 && g.IA[h] < 3)) g.IA[h] = NaN;
    }
    g.precipShift = 1; // hour bins hold the hour ending near :53
    const present = (h) => !isNaN(g.T[h]) || !isNaN(g.W[h]);
    // Precipitation: decide per year whether a missing hourly amount means "no report" or "zero".
    for (let y = g.y0; y <= g.y1; y++) {
      const h0 = dayIndex(g, y, 0, 1) * 24, h1 = Math.min(g.nH, dayIndex(g, y + 1, 0, 1) * 24);
      let nPres = 0, nNum = 0, nZero = 0;
      for (let h = h0; h < h1; h++) { if (present(h)) nPres++; if (!isNaN(g.P[h])) { nNum++; if (g.P[h] === 0) nZero++; } }
      const impliedZero = nNum > 0 && nNum / Math.max(1, nPres) < 0.5 && nZero / nNum < 0.05;
      if (impliedZero) for (let h = h0; h < h1; h++) if (isNaN(g.P[h]) && present(h)) g.P[h] = 0;
    }
    g.ptype = new Int8Array(g.nH);
    let nP = 0, nC = 0, nT = 0, nW = 0, nTd = 0;
    for (let h = 0; h < g.nH; h++) {
      const T = g.T[h];
      if (!isNaN(T)) nT++; if (!isNaN(g.W[h])) nW++; if (!isNaN(g.Td[h])) nTd++;
      if (!isNaN(g.P[h])) nP++; if (!isNaN(g.C[h])) nC++;
      const p = g.P[h];
      if (p > 0.0002) {
        let c = g.wx[h];
        if (c <= 0) { // no usable present-weather code: use a wet-bulb approximation
          const tw = isNaN(g.Td[h]) ? T : T - (T - g.Td[h]) / 3;
          c = isNaN(tw) ? 1 : tw <= 33.5 ? 2 : 1;
        }
        g.ptype[h] = c;
      }
    }
    let nA = 0, nV = 0; for (let h = 0; h < g.nH; h++) { if (!isNaN(g.A[h]) || !isNaN(g.SLP[h])) nA++; if (!isNaN(g.V[h])) nV++; }
    g.has = { T: nT > 0.05 * g.nH, Td: nTd > 0.05 * g.nH, W: nW > 0.05 * g.nH, P: nP > 0.05 * g.nH, C: nC > 0.05 * g.nH, A: nA > 0.05 * g.nH, V: nV > 0.05 * g.nH, snow: false };
    g.routinePresent = g.dist.map((v)=>v !== 255 ? 1 : 0);
    delete g.dist;
    return g;
  }

  /* ---------- readings checked one by one against NOAA records or nearby stations and found false ----------
     [first day, last day, fields, test, reason]. The test is a range of false values, or {altimeter: mb} for a sea-level pressure
     further than that from the altimeter setting in the same report (or with none to check it by), or {hours: [first, last]} by the
     station's clock, or {jump: degrees} for one that far from the middle of the four hours each side. No test means every reading.
     The evidence is in quality.md. */
  const ALWAYS = '9999-12-31', OFFSET = 'the station sends a false sea-level pressure';
  const DRY = 'far more rain than any airport nearby had';
  const SILENT = 'the gauge sent nothing, which had been read as no rain', CLOGGED = 'the gauge read zero, or close to it, through rain and snow';
  const WANDERS = 'the thermometer jumped by 10 to 25 degrees from hour to hour while the dew point held steady and no airport nearby agreed';
  const FALSE = {
    KBOS: [['2013-02-09', '2013-02-09', ['G', 'PK'], [97, 98.5]]], // 85 kt for one minute between 33 and 39; NOAA's final peak that day is 60 kt
    NZSP: [['1992-08-03', '1992-08-04', ['T'], [-125, -124]]], // -87°C between -73 and -68; the same report gives a low of -74.3°C
    PFTO: [['2023-01-01', ALWAYS, ['SLP'], , OFFSET]], // about 50 to 65 mb above the altimeter setting
    PACX: [['2023-01-01', ALWAYS, ['SLP'], , OFFSET]], // the same, about 63 mb
    PACE: [['2026-08-27', ALWAYS, ['SLP'], { altimeter: 8 }, OFFSET]], // 15 to 17 mb low since its first report
    PAGX: [['2026-11-13', ALWAYS, ['SLP'], { altimeter: 5 }, OFFSET]], // 15 to 25 mb high since its first report
    PAMH: [['1990-01-01', '2019-09-30', ['SLP'], , OFFSET], // scattered from 75 low to 25 high, then a steady 24 low
      ['2025-10-01', ALWAYS, ['SLP'], { altimeter: 8 }, OFFSET]], // 15 low since 2025-10-30; right between the two
    PANV: [['2019-05-01', ALWAYS, ['SLP'], { altimeter: 3 }, OFFSET]], // 5 to 20 high
    PANU: [['2024-04-25', ALWAYS, ['SLP'], { altimeter: 5 }, OFFSET]], // 9 low
    PAAV: [['2026-12-02', ALWAYS, ['SLP'], { altimeter: 5 }, OFFSET]], // 9 high
    KSFM: [['1999-08-02', '1999-09-13', ['T'], , 'the thermometer fell from 75 to 48 in an hour and then read 15 to 30 degrees below every airport nearby, under cloud too'], // 25 at midnight on August 2; not the hollow's own cold, which comes on clear, calm nights
      ['2000-06-17', '2001-09-26', ['P'], , SILENT],
      ['2001-09-27', '2002-09-04', ['P'], , 'the gauge added about an inch to every hour with rain'], // P0001, P0002, then P0100 at the end of the hour
      ['2003-03-27', '2003-03-27', ['P'], [3.7, 3.9]], // clear sky; 0.05 in at Portland
      ['2004-10-30', '2004-12-11', ['P'], , 'the gauge jumped by whole inches'], // P1199 in an hour on November 24
      ['2005-10-05', '2005-10-05', ['P'], [0.99, 1.01]], ['2005-11-06', '2005-11-06', ['P'], [0.99, 1.01]], // the same jump, once each
      ['2006-10-25', '2006-10-25', ['P'], , 'dry at every station nearby'],
      ['2017-03-27', '2017-04-09', ['P'], , 'the gauge read far too much, often under a clear sky'],
      ['2018-11-09', '2019-09-22', ['P'], , CLOGGED], ['2019-11-05', '2020-02-24', ['P'], , CLOGGED], ['2024-03-23', '2024-09-28', ['P'], , CLOGGED]],
    KDAW: [['2012-01-19', '2012-01-22', ['T'], , WANDERS]], // 42 at noon with 24 at Pease, 11 miles away
    KLEB: [['2011-01-26', '2011-01-28', ['T'], , WANDERS], ['2011-02-04', '2011-02-04', ['T'], , WANDERS], ['2011-02-06', '2011-02-07', ['T'], , WANDERS], // 60 and 59 with 26 to 34 around it
      ['2026-02-11', '2026-02-13', ['T'], , WANDERS]], // 60 with 28 to 36 around it
    KORH: [['1949-12-18', '1949-12-18', ['W'], [70, 75]], // 63 kt between 22 and 26
      ['1949-12-25', '1949-12-25', ['SLP'], [950, 951]], // 1050.8 with the first digits lost
      ['1973-01-01', '1975-10-31', ['T', 'Td'], { jump: 15 }, 'reports from another station are mixed into these years'],
      ['1974-11-01', '1975-02-28', ['T', 'Td', 'V', 'C', 'ceil'], { hours: [23, 6] }, 'the night reports came from another station'], // 10 between 36 and 34 in steady rain
      ['1975-03-01', '1976-12-31', ['SLP'], { hours: [23, 6] }, 'night pressures were about 22 mb low'],
      ['1980-11-10', '1980-11-10', ['T'], [100, 102]], // 40 either side
      ['1984-11-01', '1984-12-26', ['T'], { hours: [0, 23] }, 'garbled in the archive, from 14 degrees low to 130 above zero'], // NOAA's daily highs and lows are right
      ['1986-01-14', '1986-01-15', ['T'], [30, 45]], // the dew point fell to -15 and the day began near -4
      ['1990-10-18', '1990-11-11', ['W'], { hours: [21, 6] }, 'night winds were multiplied by about four in many reports'], // 11, 40, 9, 43 kt in turn
      ['1990-12-05', '1990-12-05', ['Td'], [-40, -30]], // 20 and 18 either side
      ['1997-08-01', '1997-08-01', ['G', 'PK'], [147, 148]], // 128 kt in a 7 kt breeze under a clear sky
      ['2000-05-08', '2000-05-09', ['Td'], [70, 90]], // up to 84, with 59 to 65 at Westfield and Boston
      ['2008-02-27', '2008-02-27', ['W', 'G', 'PK'], [50, 160]], // 118 and 116 kt from an iced-up sensor; calm an hour later
      ['2013-02-20', '2013-02-20', ['T'], [0, 5]], // 36 to 2 within the hour, then nothing
      ['2016-04-01', '2016-04-01', ['SLP'], [1060, 1070]], // 1001 by the altimeter
      ['2021-01-26', '2021-01-28', ['P'], , 'the gauge added 4.6 inches in light snow, with 0.3 or less at Boston and Westfield']],
    KPWM: [['1995-03-14', '1995-10-26', ['P'], , SILENT]],
    KMHT: [['1997-01-01', '1997-11-14', ['P'], , SILENT]],
  };
  /** Whether a day's rain at a station is known to be false. Daily totals summed from hourly reports need this too. */
  const falseRain = (id, day) => (FALSE[id] || []).some(([from, to, fields]) => fields.includes('P') && day >= from && day <= to);
  /** Whether a day's temperatures at a station are known to be false. Its high and low, from any source, came from the same thermometer. */
  const falseTemperature = (id, day) => (FALSE[id] || []).some(([from, to, fields, test]) => fields.includes('T') && !test && day >= from && day <= to);
  /** Stations sending a false sea-level pressure now. Leaderboards have no altimeter setting to check it by. */
  const falsePressure = (id) => (FALSE[id] || []).some(([, to, fields]) => to === ALWAYS && fields.includes('SLP'));

  /* ---------- quality control: suspect values are set aside (kept in g.qc), never deleted from the cache ---------- */
  function qcGrid(g) {
    const flags = [], N = g.nH, cap = (n) => flags.length < 20000;
    const flag = (kind, i, v, val, reason) => { if (cap()) flags.push({ kind, i, v, val, reason }); };
    const NAMES = { G: 'gust', PK: 'peak wind', W: 'wind', T: 'temperature', Td: 'dew point', SLP: 'sea-level pressure', P: 'precipitation' };
    for (const [from, to, fields, test, reason] of [...(FALSE[g.icao] || []), ...(g.falseRain || []).map(([a, b]) => [a, b, ['P'], , DRY])]) {
      const range = Array.isArray(test) ? test : null, apart = test && test.altimeter, hours = test && test.hours, jump = test && test.jump;
      const inside = (h) => hours[0] <= hours[1] ? h >= hours[0] && h <= hours[1] : h >= hours[0] || h <= hours[1];
      const middle = (f, h) => { const v = []; for (let k = -4; k <= 4; k++) if (k && g[f][h + k] === g[f][h + k]) v.push(g[f][h + k]); return v.length < 3 ? NaN : v.sort((a, b) => a - b)[v.length >> 1]; };
      const drop = []; // found first, blanked after, so one false reading still counts among the hours around the next
      let first = -1, sample = NaN, count = 0; // a sensor that is always wrong gets one line in the list, not one per hour
      for (let d = 0; d < g.nDays; d++) {
        const day = `${g.dayY[d]}-${String(g.dayM[d] + 1).padStart(2, '0')}-${String(g.dayD[d]).padStart(2, '0')}`;
        if (day < from || day > to) continue;
        for (const f of fields) for (let h = d * 24; h < d * 24 + 24; h++) {
          const x = g[f][h]; if (isNaN(x) || (range && !(x >= range[0] && x <= range[1]))) continue;
          if (apart && Math.abs(x - g.A[h] * 33.8639) <= apart) continue; // agrees, so the sensor was right
          if (hours && !inside(h - d * 24) || jump && !(Math.abs(x - middle(f, h)) > jump)) continue;
          if (range) flag('hour', h, NAMES[f], x, 'checked against NOAA records and found false'); else { count++; if (first < 0) { first = h; sample = x; } }
          drop.push([f, h]);
        }
      }
      for (const [f, h] of drop) g[f][h] = NaN;
      if (count) flag('hour', first, NAMES[fields[0]], sample, `${count.toLocaleString('en-US')} hourly values from here ${to < '9999' ? 'to ' + to : 'on'}: ${reason}`);
    }
    // A stored airport's false rain (airports/index.json) goes from the daily totals too.
    for (const [a, b] of g.falseRain || []) { for (const [day, row] of g.officialDaily || []) if (day >= a && day <= b) row.prcp = NaN; }
    // NOAA days filed under the wrong date at a stored airport.
    for (const [a, b, fields] of g.noaaSkip || []) for (const [day, row] of g.officialDaily || []) if (day >= a && day <= b) for (const f of fields) row[f] = NaN;
    // The day's high and low came from the same thermometer, whoever published them.
    if ((FALSE[g.icao] || []).some(([, , fields, test]) => fields.includes('T') && !test)) for (let d = 0; d < g.nDays; d++) {
      const day = `${g.dayY[d]}-${String(g.dayM[d] + 1).padStart(2, '0')}-${String(g.dayD[d]).padStart(2, '0')}`;
      if (!falseTemperature(g.icao, day)) continue;
      const row = g.officialDaily?.get(day); if (row) row.tmax = row.tmin = NaN;
      if (g.directDaily) delete g.directDaily[day];
      for (const k of ['tmax', 'tmin']) if (g.iemDaily?.[k]) g.iemDaily[k][d] = NaN;
    }
    // Alaska has truly had 924.8 mb (Shemya, 2020) and 1078.4 mb (Northway, 1989). Elsewhere in the archive such values were all errors.
    const [slpLow, slpHigh] = /^P[AFOP]/.test(g.icao || '') ? [920, 1085] : [925, 1070];
    const near = (arr, h, dir, span = 2) => { for (let k = 1; k <= span; k++) { const j = h + dir * k; if (j >= 0 && j < N && !isNaN(arr[j])) return arr[j]; } return NaN; };
    const robust = (arr) => {
      const b = Array.from({ length: 288 }, () => []);
      for (let h = 0; h < N; h++) { const x = arr[h]; if (!isNaN(x)) b[g.dayM[(h / 24) | 0] * 24 + (h % 24)].push(x); }
      return b.map((v) => { if (v.length < 30) return null; v.sort((a, c) => a - c); const med = v[v.length >> 1], dev = v.map((x) => Math.abs(x - med)).sort((a, c) => a - c); return { med, sd: Math.max(2, dev[dev.length >> 1] * 1.4826) }; });
    };
    const tempQC = (arr, name, extra) => {
      const st = robust(arr);
      for (let h = 0; h < N; h++) {
        const x = arr[h]; if (isNaN(x)) continue; let why = null;
        if (x < (g.polar?-150:-80) || x > 130) why = 'outside physical limits';
        else {
          const s2 = st[g.dayM[(h / 24) | 0] * 24 + (h % 24)];
          if (s2 && Math.abs(x - s2.med) > Math.max(6 * s2.sd, 35)) why = `${Math.round(Math.abs(x - s2.med))}° from the usual value for this month and hour`;
          else { const a = near(arr, h, -1), b = near(arr, h, 1); if (!isNaN(a) && !isNaN(b) && ((x - a > 25 && x - b > 25) || (a - x > 25 && b - x > 25))) why = 'isolated spike against the neighboring hours'; }
        }
        if (!why && extra) why = extra(h, x);
        if (why) { flag('hour', h, name, x, why); arr[h] = NaN; }
      }
    };
    // IEM decodes a missing temperature or dew point as 0°C in some older reports (filled-reports.js)
    FilledReports.flagGrid(g).forEach((f, h) => {
      const arr = g[f]; flag('hour', h, f === 'T' ? 'temperature' : 'dew point', arr[h], 'missing in the original report and filled in as 0°C'); arr[h] = NaN;
    });
    tempQC(g.T, 'temperature');
    tempQC(g.Td, 'dew point', (h, x) => (!isNaN(g.T[h]) && x > g.T[h] + 1.5 ? 'dew point above the temperature' : null));
    // One strong hourly wind with calm hours either side, no gust and no thunder is a typing or transmission error (57 kt between 6 and 7).
    for (let h = 0; h < N; h++) {
      const W = g.W[h]; if (!(W >= 35) || g.G[h] >= W || g.PK[h] >= W) continue;
      let known = 0, support = false;
      for (let j = Math.max(0, h - 2); j <= Math.min(N - 1, h + 2); j++) {
        if (/TS|SQ|FC/.test(g.wxs[j] || '')) support = true;
        if (j === h) continue;
        if (!isNaN(g.W[j])) known++;
        if (g.W[j] >= 0.4 * W || g.G[j] >= 0.5 * W || g.PK[j] >= 0.5 * W) support = true;
      }
      if (known >= 2 && !support) { flag('hour', h, 'wind', W, 'isolated spike against the neighboring hours, with no gust reported'); g.W[h] = NaN; }
    }
    for (let h = 0; h < N; h++) {
      const W = g.W[h];
      if (W > 100) { flag('hour', h, 'wind', W, 'sustained wind above 100 mph'); g.W[h] = NaN; }
      const gustOk = (val) => {
        if (val > 150) return false;
        if (val < 60) return true;
        if (g.W[h] >= 0.25 * val) return true;
        for (let j = h - 3; j <= h + 3; j++) { if (j === h || j < 0 || j >= N) continue; if (g.W[j] >= 0.3 * val || g.G[j] >= 0.5 * val || g.PK[j] >= 0.5 * val) return true; }
        return false;
      };
      const G = g.G[h];
      if (!isNaN(G)) {
        if (!isNaN(g.W[h]) && G < g.W[h] - 1) { flag('hour', h, 'gust', G, 'gust lower than the sustained wind'); g.G[h] = NaN; }
        else if (!gustOk(G)) { flag('hour', h, 'gust', G, 'not supported by the winds and gusts around it'); g.G[h] = NaN; }
      }
      const PK = g.PK[h];
      if (!isNaN(PK) && !gustOk(PK)) { flag('hour', h, 'peak wind', PK, 'not supported by the winds and gusts around it'); g.PK[h] = NaN; }
      const S = g.SLP[h];
      if (!isNaN(S)) {
        let why = S < slpLow || S > slpHigh ? 'outside physical limits' : null;
        if (!why) { const a = near(g.SLP, h, -1), b = near(g.SLP, h, 1); if (!isNaN(a) && !isNaN(b) && ((S - a > 10 && S - b > 10) || (a - S > 10 && b - S > 10))) why = 'isolated spike against the neighboring hours'; }
        if (why) { flag('hour', h, 'sea-level pressure', S, why); g.SLP[h] = NaN; }
      }
      const A = g.A[h]; if (!isNaN(A) && (A < 27 || A > 31.6)) { flag('hour', h, 'altimeter', A, 'outside physical limits'); g.A[h] = NaN; }
      const P = g.P[h];
      if (P > 5) { flag('hour', h, 'precipitation', P, 'more than 5 in in an hour'); g.P[h] = NaN; }
      else if (P >= 2) { const a = near(g.P, h, -1, 1), b = near(g.P, h, 1, 1); if (!(a > 0.05) && !(b > 0.05) && !/TS|RA|SN|DZ|PL|GR|UP/.test(g.wxs[h - 1] || '') && !/TS|RA|SN|DZ|PL|GR|UP/.test(g.wxs[h] || '')) { flag('hour', h, 'precipitation', P, 'isolated large amount with no precipitation reported'); g.P[h] = NaN; } }
      const V = g.V[h]; if (!isNaN(V) && (V < 0 || V > 99)) { flag('hour', h, 'visibility', V, 'outside reportable values'); g.V[h] = NaN; }
    }
    // A gauge that reads zero all year while the same station reports rain was not working. Deserts pass: they have few rain days or some rain.
    for (let y = g.y0; y <= g.y1; y++) {
      const d0 = Math.max(0, dayIndex(g, y, 0, 1)), d1 = Math.min(g.nDays, dayIndex(g, y + 1, 0, 1));
      let hours = 0, sum = 0, wet = 0;
      for (let d = d0; d < d1; d++) { let rain = false; for (let h = d * 24; h < d * 24 + 24; h++) { if (isNaN(g.P[h])) continue; hours++; sum += g.P[h]; if (!rain && /RA/.test(g.wxs[h] || '')) rain = true; } if (rain) wet++; }
      if (hours >= 2000 && sum < 0.1 && wet >= 30) { flag('day', d0, 'precipitation, all year', sum, `gauge read zero all year, though rain was reported on ${wet} days`); g.P.fill(NaN, d0 * 24, d1 * 24); }
    }
    const cli = g.iemDaily || g.cli;
    if (cli) {
      let cum = 0, have = 0, tot = 0;
      for (let d = 0; d < g.nDays; d++) {
        if (g.dayM[d] === 6 && g.dayD[d] === 1) { cum = 0; have = 0; tot = 0; }
        const sn = cli.snow[d];
        if (sn > 40) { flag('day', d, 'snowfall', sn, 'more than 40 in in a day'); cli.snow[d] = NaN; }
        else if (sn >= 2 && cli.tmin[d] > 36) { flag('day', d, 'snowfall', sn, 'snowfall on a day that stayed above freezing'); cli.snow[d] = NaN; }
        tot++; if (!isNaN(cli.snow[d])) { cum += cli.snow[d]; have++; }
        const dp = cli.depth[d];
        if (!isNaN(dp) && dp > 0) {
          let why = null;
          if (dp > 120) why = 'more than 120 in on the ground';
          else if (have >= 0.9 * tot && tot > 20 && dp > cum + 6) why = `more snow on the ground (${Math.round(dp)} in) than fell all season (${Math.round(cum)} in)`;
          else { const a = d > 0 ? cli.depth[d - 1] : NaN, b = d + 1 < g.nDays ? cli.depth[d + 1] : NaN, s0 = isNaN(sn) ? 0 : sn; if (!isNaN(a) && !isNaN(b) && dp >= a + s0 + 8 && dp >= b + 8) why = 'one-day jump in depth with no matching snowfall'; }
          if (why) { flag('day', d, 'snow depth', dp, why); cli.depth[d] = NaN; }
        }
        if (cli.precip[d] > 15) { flag('day', d, 'precipitation (daily report)', cli.precip[d], 'more than 15 in in a day'); cli.precip[d] = NaN; }
      }
    }
    return flags;
  }

  return { createGrid, dayIndex, doyOf, sky, wxClass, num, numT, ingestIEM, ingestPacked, finalize, qcGrid, falseRain, falseTemperature, falsePressure };
});
