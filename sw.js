// Guarda la app para que abra sin cobertura. Sirve lo guardado y lo actualiza por detrás:
// tras subir cambios a GitHub, la app se recarga sola cuando los tiene. Al publicar hay que subir este número y el de js/app.js.
const CACHE = 'motor-17';
const FILES = ['./', 'index.html', 'css/style.css', 'fonts/motor.ttf', 'js/app.js', 'js/engines.js', 'js/speed.js', 'js/dash.js', 'js/faces.js', 'js/clusters.js', 'js/engine-view.js', 'js/commander.js', 'audio/engine-worklet.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('motor-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    if (new URL(e.request.url).searchParams.has('nueva')) return fetch(e.request);
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
