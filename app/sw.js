/* Zafriq app service worker.
   Network first, so a new version reaches installed phones and laptops on the
   next open; the cache is only used when there is no connection.
   Bump VERSION whenever the app files change. */
const VERSION = 'zafriq-app-2.3.0';
const ASSETS = ['./', './index.html', './app.js', './sync.js', './edward.js', './receipts.js', './money.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Only handle this app's own files. Sync calls to the database go straight to the network.
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(resp => {
      if (resp.ok) { const copy = resp.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return resp;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
