// Offline support for the want list (written by wants.py).
const SHELL = 'wants-shell-v1', IMG = 'wants-img-v1';
const IMG_HOSTS = /(^|\.)(tcgdex\.net|pokemontcg\.io|scrydex\.com)$/;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL)
    .then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-180.png']))
    .catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // the page: network first so a rebuilt list shows up, but give up after 4 s
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const cached = await cache.match(req, {ignoreSearch: true});
      const net = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; });
      e.waitUntil(net.catch(() => {}));
      try {
        return await (cached ? Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]) : net);
      } catch (err) {
        return cached || (await cache.match('./')) || Response.error();
      }
    })());
  } else if (IMG_HOSTS.test(url.hostname)) {
    // card images and symbols: cache first, keep whatever we fetch
    e.respondWith((async () => {
      const cache = await caches.open(IMG);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok || r.type === 'opaque') cache.put(req.url, r.clone());
        return r;
      } catch (err) { return Response.error(); }
    })());
  }
});
