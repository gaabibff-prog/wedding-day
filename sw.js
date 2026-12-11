/* Offline support: the app opens straight from the phone, with or without signal.
   With signal, newer files download quietly in the background and are used next time. */
const CACHE = 'gabi-day-v29';
const FILES = ['./', './index.html', './app.js', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'gabi-share').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Android: Share → Wedding Day puts a screenshot or text into New inquiry */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share-inquiry')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData(), c = await caches.open('gabi-share'), files = fd.getAll('pics').filter((f) => f && f.size), keys = [];
        for (let i = 0; i < files.length && i < 4; i++) { const k = Date.now() + '-' + i; await c.put('./shared-' + k, new Response(files[i])); keys.push(k); }
        await c.put('./shared-meta', new Response(JSON.stringify({ title: fd.get('title') || '', text: fd.get('text') || '', url: fd.get('url') || '', files: keys })));
      } catch (x) {}
      return Response.redirect('./#inquiry', 303);
    })());
    return;
  }
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req, { cache: 'no-cache' }).then((res) => { if (res && res.ok) c.put(req, res.clone()); return res; });
      if (hit) { e.waitUntil(net.catch(() => null)); return hit; }
      return net.catch(() => c.match('./index.html'));
    }))
  );
});
