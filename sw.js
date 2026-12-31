// Network first so updates arrive at once; the cache takes over when offline
// or when the network is too slow.
const V = 'oathkeep-1';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', ...['main', 'ui', 'render', 'art', 'icons', 'audio', 'sim', 'ai', 'map', 'geo', 'scen', 'city', 'eyes', 'wars', 'wild', 'path', 'data', 'dmath', 'net', 'i18n', 'lang-it', 'lang-pr'].map(f => `src/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('oathkeep-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), hit = () => c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    try { return await Promise.race([net, new Promise((_, no) => setTimeout(no, 3000, new Error('slow')))]); } catch { return (await hit()) || net; }
  })());
});
