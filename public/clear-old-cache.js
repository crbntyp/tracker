// The first version cached every response, API data and logout included.
self.addEventListener('activate', (event) => event.waitUntil(caches.delete('trckr-v1')))
