const scope = new URL(self.registration.scope);
const prefix = `six-degrees-of-music:${scope.pathname}:`;
const version = `${prefix}5e2cc999dcb51c8b`;
const files = ["index.html","app/game.js","app/graph.js","app/icons.js","app/main.js","app/map-view.js","app/networks.js","app/styles.css","app/versus.js","graph.json","encores.json","genres.json","images.json","manifest.webmanifest","icons/vinyl-192.png","icons/vinyl-512.png","images/bands-01.jpg","images/bands-02.jpg","images/bands-03.jpg","images/bands-04.jpg","images/bands-05.jpg","images/bands-06.jpg","images/bands-07.jpg","images/people-01.jpg","images/people-02.jpg","images/people-03.jpg","images/people-04.jpg","images/people-05.jpg","images/people-06.jpg","images/people-07.jpg","images/people-08.jpg","images/people-09.jpg","images/people-10.jpg","images/people-11.jpg"];
const index = scope.href;
const indexPath = new URL('index.html', scope).pathname;
const assets = new Set(files.map(file => new URL(file === 'index.html' ? './' : file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;
  const isEntry = event.request.mode === 'navigate' &&
    (url.pathname === scope.pathname || url.pathname === indexPath);
  const asset = isEntry ? index : url.href;
  if (!assets.has(asset)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return await cache.match(asset) ?? fetch(event.request);
  })());
});
