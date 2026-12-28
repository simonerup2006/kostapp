// Henter altid nyeste version, når der er net, og bruger den gemte kopi uden net.
const CACHE = 'kostapp';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'library.js', 'tekst.js', 'health.js', 'app.js', 'gabarito.woff2', 'manifest.webmanifest', 'ikon-180.png', 'ikon-192.png', 'ikon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.url.endsWith('.ics')) return; // kalenderfiler åbnes direkte af telefonen
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request.url, { cache: 'no-cache' });
      if (r.ok) await cache.put(e.request.url, r.clone());
      return r;
    } catch {
      return (await cache.match(e.request.url, { ignoreSearch: true })) || Response.error();
    }
  })());
});
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || 'Kostapp', { body: m.body || '', icon: 'ikon-192.png', tag: 'maddag' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].focus() : self.clients.openWindow('./')));
});
