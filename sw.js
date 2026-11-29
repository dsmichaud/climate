/* Station Climate offline support: the app shell and chart library are cached so the app opens
   without a connection; station data are cached by the app itself (IndexedDB), and files prepared
   by the nightly GitHub step are kept here too. */
const VERSION = 'sc-v2.0.0';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), same = url.origin === location.origin;
  const isLib = /cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname);
  if (same && (url.pathname.endsWith('/') || url.pathname.endsWith('index.html'))) {
    // network first for the page itself so updates arrive; fall back to the cached copy offline
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(VERSION).then((ca) => ca.put(req, c)); return r; }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
  } else if (same && url.pathname.includes('/data/')) {
    // nightly data files: fresh when online, cached copy offline
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION + '-data').then((ca) => ca.put(req, c)); } return r; }).catch(() => caches.match(req)));
  } else if (same || isLib) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSION).then((ca) => ca.put(req, c)); } return r; })));
  }
});
