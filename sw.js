// Lamp service worker: keeps the app itself on the device so it opens without the internet.
const SHELL = 'lamp-shell-8c04f76cec';
const FILES = ["index.html", "manifest.webmanifest", "css/app.css", "js/app.js", "js/audio.js", "js/books.js", "js/bus.js", "js/curated.js", "js/data.js", "js/desk.js", "js/explore.js", "js/notes.js", "js/reader.js", "js/search.js", "js/sheets.js", "js/store.js", "js/ui.js", "js/worker.js", "js/vendor/fflate.js", "fonts/atkinson-hyperlegible-next-latin-wght-italic.woff2", "fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2", "fonts/eb-garamond-latin-wght-italic.woff2", "fonts/eb-garamond-latin-wght-normal.woff2", "fonts/literata-latin-opsz-italic.woff2", "fonts/literata-latin-opsz-normal.woff2", "fonts/opendyslexic-latin-400-normal.woff2", "fonts/opendyslexic-latin-700-normal.woff2", "icons/apple-touch-icon.png", "icons/icon-1024.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(['./'].concat(FILES))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lamp-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(caches.match('./', { cacheName: SHELL }).then(r => r || fetch(req)).catch(() => caches.match('index.html'))); return; }
  if (url.pathname.endsWith('/data/manifest.json')) { e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
