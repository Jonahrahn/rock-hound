/*
 * Rock Hound service worker.
 *
 * - The app itself is precached, so it opens with no signal.
 * - USGS data is kept once fetched (each import has its own URLs).
 * - Map tiles, mineral photos and land lookups are kept as you use them, so
 *   places you've looked at stay available offline. Nothing is bulk-downloaded:
 *   the tile providers' usage policies don't allow it.
 *
 * The build fills in VERSION and PRECACHE (see vite.config.ts).
 */

const VERSION = '__VERSION__'
const PRECACHE = self.__PRECACHE__

const SHELL = `shell-${VERSION}`
const DATA = 'data-v1'
const TILES = 'tiles-v1'
const PHOTOS = 'photos-v1'
const LAND = 'land-v1'
const KEEP = new Set([SHELL, DATA, TILES, PHOTOS, LAND])

/** Rough caps so the cache can't grow without bound (oldest entries go first) */
const LIMITS = { [TILES]: 4000, [PHOTOS]: 800, [LAND]: 600 }
/** Tiles newer than this are served without asking the network */
const TILE_FRESH_MS = 7 * 24 * 60 * 60 * 1000
const STAMP = 'x-rock-hound-cached-at'

const TILE_HOSTS = /(^|\.)(tile\.opentopomap\.org|tile\.openstreetmap\.org|server\.arcgisonline\.com)$/
const BLM_HOSTS = /^(gis\.blm\.gov|nlsdbpubgis\.blm\.gov)$/

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (!KEEP.has(key)) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, SHELL, new URL('./', self.registration.scope).href))
    return
  }
  if (url.origin === self.location.origin) {
    if (url.pathname.includes('/data/mrds/')) event.respondWith(regionFile(req))
    else if (url.pathname.endsWith('/data/mrds-index.json')) event.respondWith(networkFirst(req, DATA))
    else event.respondWith(cacheFirst(req, SHELL))
    return
  }
  if (TILE_HOSTS.test(url.hostname) || (BLM_HOSTS.test(url.hostname) && url.pathname.includes('/tile/'))) {
    event.respondWith(tile(req))
    return
  }
  if (url.hostname === 'upload.wikimedia.org') {
    event.respondWith(cacheFirst(req, PHOTOS))
    return
  }
  if (BLM_HOSTS.test(url.hostname)) {
    event.respondWith(networkFirst(req, LAND))
  }
})

/** Opaque (no-CORS) responses are padded to megabytes of quota each, so never keep them */
const cacheable = (res) => res && res.ok && res.type !== 'opaque'

async function put(cacheName, req, res) {
  const cache = await caches.open(cacheName)
  await cache.put(req, res)
  const limit = LIMITS[cacheName]
  if (limit && Math.random() < 0.05) await trim(cache, limit)
}

async function trim(cache, limit) {
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i])
}

async function cacheFirst(req, cacheName) {
  const hit = await caches.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (cacheable(res)) await put(cacheName, req, res.clone())
  return res
}

async function networkFirst(req, cacheName, fallbackUrl) {
  try {
    const res = await fetch(req)
    if (cacheable(res)) await put(cacheName, fallbackUrl && req.mode === 'navigate' ? fallbackUrl : req, res.clone())
    return res
  } catch (err) {
    // Prefer this strategy's own cache: it holds the newest copy (e.g. the USGS index
    // that matches the region files kept in DATA), then anything precached
    const own = await caches.open(cacheName)
    const hit =
      (await own.match(req, { ignoreSearch: req.mode === 'navigate' })) ??
      (await caches.match(req, { ignoreSearch: req.mode === 'navigate' })) ??
      (fallbackUrl ? await caches.match(fallbackUrl) : undefined)
    if (hit) return hit
    throw err
  }
}

/** Region files: keep the current import's copy, drop copies from older imports */
async function regionFile(req) {
  const hit = await caches.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (cacheable(res)) {
    const cache = await caches.open(DATA)
    const path = new URL(req.url).pathname
    for (const key of await cache.keys()) {
      if (new URL(key.url).pathname === path) await cache.delete(key)
    }
    await cache.put(req, res.clone())
  }
  return res
}

/** Tiles: fresh copy from cache, else the network, else a stale copy */
async function tile(req) {
  const hit = await caches.match(req)
  const age = hit ? Date.now() - Number(hit.headers.get(STAMP) ?? 0) : Infinity
  if (hit && age < TILE_FRESH_MS) return hit
  try {
    const res = await fetch(req)
    if (cacheable(res)) await put(TILES, req, await stamped(res.clone()))
    return res
  } catch (err) {
    if (hit) return hit
    throw err
  }
}

async function stamped(res) {
  const headers = new Headers(res.headers)
  headers.set(STAMP, String(Date.now()))
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers })
}
