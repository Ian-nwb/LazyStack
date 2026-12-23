// Offline copy. Pages come from the network when there is one, so updates arrive; hashed files come from the cache.
const CACHE = 'lazystack-pocket-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('lazystack-pocket-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())))
self.addEventListener('message', event => {
  if (event.data?.type === 'keep' && Array.isArray(event.data.urls)) event.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(event.data.urls.map(url => cache.match(url).then(hit => hit || cache.add(url))))))
})
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const save = response => { if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy))) } return response }
  event.respondWith(request.mode === 'navigate'
    ? fetch(request).then(save).catch(() => caches.match(request, { ignoreSearch: true }).then(hit => hit || caches.match('./')))
    : caches.match(request).then(hit => hit || fetch(request).then(save)))
})
