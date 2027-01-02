/* Station Climate offline support: the app shell, chart library and map library are cached so the app opens
   without a connection; station data are cached by the app itself (IndexedDB), and files prepared
   by the nightly GitHub step are kept here too. Map tiles, radar and live data always come from the network. */
const VERSION = 'station-climate-pages-v75';
const DATA_CACHE = 'station-climate-pages-v1-data';
const SHELL = ['./filled-reports.js?v=1','./quality.js?v=7','./fast/pack.js?v=2','./city-names.js?v=2','./world-stations.js?v=1','./world-weather.js?v=2','./history-ranks.js?v=8','./unusual.js?v=4', './milestones.js?v=1', './conditions.js?v=1', './stretch-match.js?v=1', './good-days.js?v=1', './hour-climate.js?v=1', './hour-pairs.js?v=1', './decades.js?v=1', './decades-view.js?v=1', './now-products.js?v=1', './report-audit.js?v=3', './climate-check.js?v=13', './', './index.html', './site.css?v=1', './airports/index.json?v=5', './observation-snapshots.js?v=1', './regional-extremes.js?v=9', './wmo-history.js?v=3', './snow-depth.js?v=2', './region-depth.js?v=1', './canada.js?v=1', './national-extremes.js?v=10', './station-weather.js?v=2', './station-place-search.js?v=1', './station-history.js?v=3', './station-moves.js?v=1', './station-time-compare.js?v=1', './snow/snow.js?v=3', './city/search.js?v=1', './checkup/notes.js?v=4', './record-finder.js?v=5', './record-finder.css?v=1', './event-replay.js?v=15', './replay-lanes.css?v=1', './nws-search.js?v=14', './nws-search.css?v=1', './live-stations.js?v=20', './station-symbols.js?v=1', './station-model.js?v=15', './station-symbols-license.txt', './staged-load.js?v=2', './thresholds.js?v=1', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './icon-maskable-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => (k.startsWith('station-climate-pages-') || k === 'sc-v3.0.0' || k === 'sc-v3.0.0-data') && k !== VERSION && k !== DATA_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), same = url.origin === location.origin;
  const isLib = /cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname);
  if (same && (/\/api\//.test(url.pathname) || /\/proxy(\/|$)/.test(url.pathname))) return; // the PC service answers these itself
  if (same && (url.pathname.endsWith('/') || url.pathname.endsWith('index.html'))) {
    // network first for the page itself so updates arrive; fall back to the cached copy offline
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((ca) => ca.put(req, c)); } return r; }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
  } else if (url.origin === 'https://dsmichaud.github.io' && url.pathname.startsWith('/climate/data/')) {
    // nightly data files: fresh when online, cached copy offline
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(DATA_CACHE).then((ca) => ca.put(req, c)); } return r; }).catch(() => caches.match(req)));
  } else if (same || isLib) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSION).then((ca) => ca.put(req, c)); } return r; })));
  }
});
