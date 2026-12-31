/* Counts visits by country and U.S. state. Stored: totals per place, and a hash of each browser's random ID so it is counted once.
   Never stored: IP addresses, cities, pages, times. The place is the one Cloudflare gives for the connection. */
const SITE = 'https://dsmichaud.github.io';
const EARLIER = { country: 'ZZ', state: '', views: 1000, visitors: 47, first_day: '2026-12-27' };   // from the first counter, which never got a country
const TOKEN = /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})( earlier)?$/;   // "earlier": the first counter had this browser
const HEADERS = { 'Access-Control-Allow-Origin': SITE, 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
const reply = (data, status = 200) => new Response(JSON.stringify(data), { headers: HEADERS, status });
const two = (v) => (/^[A-Z]{2}$/.test(v) ? v : '');
export function place(cf) {
  const code = two(cf?.country), country = code && code !== 'XX' ? code : 'ZZ';
  return { country, state: country === 'US' ? two(cf.regionCode) : '' };
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname, here = place(request.cf);
    if (path === '/here' && request.method === 'GET') return reply(here);   // the caller's own place, not counted
    if (path !== '/counts') return reply({}, 404);
    let visit = null;
    if (request.method === 'POST') {
      if (request.headers.get('Origin') !== SITE || !request.headers.get('Content-Type')?.startsWith('text/plain')) return reply({}, 403);
      if (+request.headers.get('Content-Length') > 64) return reply({}, 413);
      const token = TOKEN.exec(await request.text());
      if (!token) return reply({}, 400);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token[1])));
      visit = { ...here, browser: Array.from(hash, (v) => v.toString(16).padStart(2, '0')).join(''), earlier: token[2] ? 1 : 0, day: new Date().toISOString().slice(0, 10) };
    } else if (request.method !== 'GET') return reply({}, 405);
    const store = env.VISITS.get(env.VISITS.idFromName('all'));
    return reply(await (await store.fetch('https://visits/', { method: 'POST', body: JSON.stringify(visit) })).json());
  },
};
export class Visits {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS browsers (browser TEXT PRIMARY KEY, earlier INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS totals (country TEXT NOT NULL, state TEXT NOT NULL, views INTEGER NOT NULL, visitors INTEGER NOT NULL, first_day TEXT NOT NULL, PRIMARY KEY (country, state))');
  }
  async fetch(request) {
    const v = await request.json();
    if (v) {
      const fresh = this.sql.exec('SELECT 1 FROM browsers WHERE browser = ?', v.browser).toArray().length ? 0 : 1;
      if (fresh) this.sql.exec('INSERT INTO browsers VALUES (?, ?)', v.browser, v.earlier);
      this.sql.exec('INSERT INTO totals VALUES (?, ?, 1, ?, ?) ON CONFLICT (country, state) DO UPDATE SET views = views + 1, visitors = visitors + excluded.visitors', v.country, v.state, fresh, v.day);
    }
    const rows = this.sql.exec('SELECT country, state, views, visitors, first_day FROM totals').toArray();
    // A browser from the first counter that has come back now counts at its place, so it leaves the unplaced ones.
    const back = this.sql.exec('SELECT COUNT(*) AS n FROM browsers WHERE earlier = 1').toArray()[0].n;
    const old = { ...EARLIER, visitors: Math.max(0, EARLIER.visitors - back) }, same = rows.find((r) => r.country === 'ZZ');
    if (same) Object.assign(same, { views: same.views + old.views, visitors: same.visitors + old.visitors, first_day: old.first_day }); else rows.push(old);
    return Response.json(rows.sort((a, b) => b.views - a.views));
  }
}
