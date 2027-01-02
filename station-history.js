(function (root) {
  'use strict';
  const facts = {
    KCON: [
      ['1995–1996', 'ASOS was installed January 12, 1995 and commissioned March 1, 1996. Its temperature sensor replaced the legacy HO83 hygrometer, and a heated tipping bucket replaced the previous precipitation gauge. NOAA notes that corrected coordinates do not indicate a move; the ASOS data collection package has not moved since commissioning.'],
      ['2004–2010', 'An all-weather precipitation gauge replaced the heated tipping bucket on August 12, 2004; an Alter shield was installed August 2, 2010. A separate snow observer about 2 miles northwest of the ASOS began in October 2004.']
    ],
    KDAW: [
      ['2005', 'NOAA lists October 20, 2005 as the start date of its hourly sonic-anemometer entry. This is not necessarily its installation date.'],
      ['2021', 'NOAA updated the published position to match the reporting sensor package. The metadata update does not establish a physical move.']
    ],
    KPSM: [
      ['1956', 'The NOAA station record begins in April 1956. The linked record does not give a dated station move, automation transition, or METAR conversion.']
    ]
  };
  function coverage(grid, throughDay) {
    const cached = new Map(), present = grid.routinePresent, dist = grid.dist;
    for (let d = 0; d <= throughDay && d < grid.nDays; d++) {
      const y = grid.dayY[d];
      if (!cached.has(y)) cached.set(y, { year: y, days: 0, hours: 0, coveredDays: 0 });
      const a = cached.get(y); a.days++;
      let n = 0;
      for (let h = d * 24; h < (d + 1) * 24; h++) if (present ? present[h] === 1 : dist?.[h] < 255) n++;
      a.hours += n; if (n) a.coveredDays++;
    }
    return [...cached.values()].map(a => ({ ...a, pct: Math.round(100 * a.hours / (24 * a.days)),
      perCoveredDay: a.coveredDays ? (a.hours / a.coveredDays).toFixed(1) : '—' }));
  }
  function render(id, grid, throughDay, table) {
    id = String(id || '').toUpperCase();
    const homr = 'https://www.ncei.noaa.gov/access/homr/services/station/search?qid=ICAO:' + encodeURIComponent(id);
    const notes = facts[id];
    const documented = notes ? '<ul>' + notes.map(([date, v]) => '<li><strong>' + date + '</strong> · ' + v + '</li>').join('') + '</ul>' : '';
    const moves = root.StationMoves ? '<p>' + root.StationMoves.history(id) + '</p>' : '';
    const coverageHtml = table(['Year', 'Days with reports', 'Hourly bins filled', 'Avg. hours per reporting day'], coverage(grid, throughDay).reverse().map(a => [a.year, a.coveredDays + ' / ' + a.days, a.pct + '%', a.perCoveredDay]));
    return '<h3>Documented station history</h3>' + moves + documented + '<p><a href="' + homr + '" target="_blank" rel="noopener">NOAA station metadata</a> · <a href="https://www.ncei.noaa.gov/access/homr/" target="_blank" rel="noopener">About the metadata archive</a></p>' +
      '<details class="method"><summary>Reporting coverage inferred from loaded observations</summary><div><p>The archive is reduced to at most one report per hourly bin. A shift in coverage or hours per reporting day can flag a change in the loaded record, but does not prove a new reporting schedule or instrument: gaps, special reports, and the selected years can also affect these numbers. The last year is counted only through the last loaded day.</p>' + coverageHtml + '</div></details>';
  }
  const api = { coverage, render };
  if (typeof module !== 'undefined') module.exports = api;
  else root.StationHistory = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
