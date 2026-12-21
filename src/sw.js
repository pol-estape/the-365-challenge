/* eslint-env serviceworker */
const CACHE_PREFIX = '365-challenge-static-'
const CACHE_VERSION = '__CACHE_VERSION__'
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION
const PRECACHE_URLS = __PRECACHE_URLS__
const PRECACHE_SET = new Set(PRECACHE_URLS)
const BLOCKED_PATH = /^\/(rest|auth|storage|realtime|functions|api)(\/|$)/
const STATIC_ASSET_PATH = /^\/(assets|icons)\//
const HASHED_ASSET_PATH = /^\/assets\//

function shouldBypass(request, url, origin) {
  if (request.method !== 'GET') return true
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true
  if (url.origin !== origin) return true
  if (url.pathname === '/sw.js') return true
  if (BLOCKED_PATH.test(url.pathname)) return true
  if (request.headers?.get('Authorization') || request.headers?.get('Range')) return true
  return false
}

function isCacheableStaticResponse(response) {
  if (!response || response.status !== 200 || response.type !== 'basic') return false
  const cacheControl = (response.headers?.get('Cache-Control') || '').toLowerCase()
  if (cacheControl.includes('no-store') || cacheControl.includes('private')) return false
  return true
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await Promise.all(PRECACHE_URLS.map(async (url) => {
      const request = HASHED_ASSET_PATH.test(url)
        ? new Request(url)
        : new Request(url, { cache: 'reload' })
      const response = await fetch(request)
      if (!isCacheableStaticResponse(response)) {
        throw new Error(`No s’ha pogut emmagatzemar el recurs estàtic: ${url}`)
      }
      await cache.put(url, response)
    }))
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }

  if (shouldBypass(request, url, self.location.origin)) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request)
      } catch {
        const cache = await caches.open(CACHE_NAME)
        return (await cache.match('/index.html'))
          || (await cache.match('/offline.html'))
          || new Response('Sense connexió a internet.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
      }
    })())
    return
  }

  const normalizedPath = url.pathname
  const isPrecached = PRECACHE_SET.has(normalizedPath) && !url.search
  const isStaticAsset = STATIC_ASSET_PATH.test(normalizedPath)
  if (!isPrecached && !isStaticAsset) return

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const cached = await cache.match(isPrecached ? normalizedPath : request)
    if (cached) return cached

    const response = await fetch(request)
    if (isCacheableStaticResponse(response) && isStaticAsset) {
      await cache.put(isPrecached ? normalizedPath : request, response.clone())
    }
    return response
  })())
})
