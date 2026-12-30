'use strict';
(() => {
  const $ = (id) => document.getElementById(id), site = new URL('../data/', document.baseURI).href;
  const store = (self.FAST_STORE || '').replace(/\/*$/, '/');
  let index;
  const get = async (url, tally) => {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw Error(`${r.status} from ${new URL(url).host}`);
    const b = new Uint8Array(await r.arrayBuffer());
    if (tally) { tally.bytes += b.length; tally.files++; }
    if (b[0] !== 31 || b[1] !== 139) return b;
    return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  };
  // Both ways end in the same place: every value of every report, in memory.
  async function compact(id, s) {
    const t = { bytes: 0, files: 0 }, from = performance.now();
    const day = s.daily ? 'daily' : 'ghcnd', first = get(`${store}${id}/${day}.bin.gz`, t).then((b) => { Pack.unpack(b); t.first = performance.now() - from; });
    const rest = [s.history && 'history', 'year'].filter(Boolean).map((n) => get(`${store}${id}/${n}.bin.gz`, t).then((b) => Pack.unpack(b).rows));
    t.rows = (await Promise.all(rest)).reduce((a, b) => a + b, 0);
    await first;
    t.all = performance.now() - from;
    return t;
  }
  async function yearly(id, s) {
    const t = { bytes: 0, files: 0, rows: 0 }, from = performance.now(), queue = [...s.years].reverse();
    const read = async (name) => new TextDecoder().decode(await get(`${site}${id}/${name}.csv.gz`, t)).trimEnd().split('\n').slice(1).map((l) => l.split(','));
    const first = read(s.daily ? 'daily' : 'ghcnd').then(() => { t.first = performance.now() - from; });
    await Promise.all(Array.from({ length: 6 }, async () => { for (let y; (y = queue.shift());) { const n = (await read(y)).length; t.rows += n; } }));
    await first;
    t.all = performance.now() - from;
    return t;
  }
  const sec = (ms) => (ms / 1000).toFixed(ms < 9950 ? 2 : 1) + ' s', mb = (b) => (b / 1e6).toFixed(1) + ' MB';
  async function run() {
    const id = $('station').value, s = index.stations[id];
    $('run').disabled = $('station').disabled = true; $('result').hidden = true; $('ratio').textContent = '';
    try {
      $('status').textContent = 'Loading the compact file…';
      const a = await compact(id, s);
      $('status').textContent = 'Loading the yearly files…';
      const b = await yearly(id, s);
      $('result').tBodies[0].replaceChildren(...[['Daily highs and lows ready', sec(a.first), sec(b.first)], ['Every hour ready', sec(a.all), sec(b.all)], ['Downloaded', mb(a.bytes), mb(b.bytes)], ['Files', a.files, b.files]].map((r) => {
        const tr = document.createElement('tr');
        r.forEach((v, i) => { const c = document.createElement(i ? 'td' : 'th'); if (!i) c.scope = 'row'; c.textContent = v; tr.append(c); });
        return tr;
      }));
      $('result').hidden = false;
      $('status').textContent = `${a.rows.toLocaleString('en-US')} hourly reports, ${s.years[0]} to ${s.years.at(-1)}.`;
      if (a.rows !== b.rows) $('ratio').textContent = `The yearly files hold ${b.rows.toLocaleString('en-US')} reports. They have grown since the compact file was made.`;
    } catch (e) { $('status').textContent = `The test stopped: ${e.message}. Try again.`; }
    $('run').disabled = $('station').disabled = false;
  }
  (async () => {
    if (!self.FAST_STORE) { $('status').textContent = 'The storage is not connected yet.'; return; }
    try {
      index = JSON.parse(new TextDecoder().decode(await get(store + 'index.json')));
      const name = (id) => self.CityNames?.[id] || id;
      $('station').replaceChildren(...Object.keys(index.stations).sort((a, b) => name(a).localeCompare(name(b))).map((id) => new Option(`${name(id)} (${id})`, id)));
      if (index.stations.KBOS) $('station').value = 'KBOS';
      $('run').disabled = false; $('run').onclick = run; $('status').textContent = '';
    } catch (e) { $('status').textContent = `The storage could not be read: ${e.message}.`; }
  })();
})();
