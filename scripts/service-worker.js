const scope = new URL(self.registration.scope);
const prefix = `six-degrees-of-music:${scope.pathname}:`;
const version = `${prefix}__BUILD_ID__`;
const files = '__BUILD_ASSETS__';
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
