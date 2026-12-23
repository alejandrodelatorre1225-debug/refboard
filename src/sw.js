// Offline mode. This runs in the background and answers for the network.
// The build fills in these two lines (see vite.config.ts)
const VERSION = '__VERSION__'
const FILES = __FILES__

const CACHE = `refboard-${VERSION}`

// first visit or new version: save every file to the phone
self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(
    // 'reload' skips the browser's own cache, so we never save an old file
    caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  )
})

// new version is ready: delete the old one
self.addEventListener('activate', (e) => {
  const clean = async () => {
    for (const key of await caches.keys()) if (key.startsWith('refboard-') && key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  }
  e.waitUntil(clean())
})

// saved copy first, so bad signal never slows it down
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const file = e.request.mode === 'navigate' ? './' : e.request
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(file, { ignoreSearch: true })) ?? fetch(e.request)))
})
