import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { detectInstallDevice } from '../src/hooks/usePwa.js'
import { saveResult } from '../src/services/proofs.js'
import { parseSupabaseConfig } from '../src/services/supabase.js'

const root = process.cwd()

function loadSw(precacheUrls = ['/', '/index.html', '/offline.html', '/assets/app-abc.js']) {
  const listeners = new Map()
  const store = new Map()
  const deletedCaches = []
  let skipWaitingCalled = false
  let claimed = false

  function makeCache(name) {
    if (!store.has(name)) store.set(name, new Map())
    const entries = store.get(name)
    return {
      async put(key, res) { entries.set(typeof key === 'string' ? key : key.url, res) },
      async match(key) { return entries.get(typeof key === 'string' ? key : key.url) },
    }
  }

  const caches = {
    async open(name) { return makeCache(name) },
    async keys() { return [...store.keys()] },
    async delete(name) { deletedCaches.push(name); return store.delete(name) },
  }

  const fetchCalls = []
  let fetchHandler = async () => new Response('ok', { status: 200, headers: { 'Cache-Control': 'public, max-age=31536000' } })

  const context = {
    URL,
    Set,
    Map,
    Promise,
    JSON,
    Request: class MockRequest {
      constructor(url, init = {}) {
        this.url = typeof url === 'string' ? url : url.url
        this.method = init.method || 'GET'
        this.mode = init.mode || 'cors'
        this.headers = new Headers(init.headers || {})
      }
    },
    Response,
    Headers,
    caches,
    fetch: async (req) => {
      fetchCalls.push(typeof req === 'string' ? req : req.url)
      return fetchHandler(req)
    },
    self: {
      location: { origin: 'https://365.example.com' },
      addEventListener(type, fn) { listeners.set(type, fn) },
      skipWaiting() { skipWaitingCalled = true },
      clients: { async claim() { claimed = true } },
    },
  }

  const source = readFileSync(join(root, 'src/sw.js'), 'utf8')
    .replace('__CACHE_VERSION__', 'v2test')
    .replace('__PRECACHE_URLS__', JSON.stringify(precacheUrls))
  vm.runInNewContext(source, context, { filename: 'sw.js' })

  const makeFetchEvent = (url, init = {}) => {
    const req = new context.Request(url, init)
    let responded = null
    return {
      request: req,
      respondWith(promise) { responded = promise },
      get responded() { return responded },
    }
  }

  return {
    listeners,
    store,
    deletedCaches,
    fetchCalls,
    setFetchHandler(fn) { fetchHandler = fn },
    makeFetchEvent,
    get skipWaitingCalled() { return skipWaitingCalled },
    get claimed() { return claimed },
  }
}

test('El service worker no intercepta ni desa dades privades, Supabase, vídeos o peticions no-GET', async () => {
  const sw = loadSw()
  const onFetch = sw.listeners.get('fetch')

  const bypassed = [
    ['https://abc.supabase.co/rest/v1/season_scores', {}],
    ['https://abc.supabase.co/storage/v1/object/sign/challenge-proofs/2026/pol/foto.webp?token=xyz', {}],
    ['https://abc.supabase.co/auth/v1/token', { method: 'POST' }],
    ['https://365.example.com/rest/v1/attempts', {}],
    ['https://365.example.com/auth/v1/user', {}],
    ['https://365.example.com/storage/v1/object/proof.mp4', {}],
    ['https://365.example.com/realtime/v1/websocket', {}],
    ['https://365.example.com/api/secret', {}],
    ['https://365.example.com/assets/secret.js', { headers: { Authorization: 'Bearer tok' } }],
    ['https://365.example.com/assets/video.mp4', { headers: { Range: 'bytes=0-100' } }],
    ['https://365.example.com/assets/app-abc.js', { method: 'POST' }],
    ['https://365.example.com/sw.js', {}],
  ]

  for (const [url, init] of bypassed) {
    const event = sw.makeFetchEvent(url, init)
    onFetch(event)
    assert.equal(event.responded, null, `No hauria d’interceptar ${url}`)
  }
})

test('Navegació amb estratègia network-first i fallback offline sense cachejar rutes privades', async () => {
  const sw = loadSw()
  const onFetch = sw.listeners.get('fetch')
  const cache = await sw.store.get('365-challenge-static-v2test') ?? (() => {
    sw.store.set('365-challenge-static-v2test', new Map())
    return sw.store.get('365-challenge-static-v2test')
  })()
  cache.set('/index.html', new Response('SHELL', { status: 200 }))

  sw.setFetchHandler(async () => new Response('ONLINE_HTML', { status: 200 }))
  const onlineEvent = sw.makeFetchEvent('https://365.example.com/nova-contrasenya?code=123', { mode: 'navigate' })
  onFetch(onlineEvent)
  assert.equal(await (await onlineEvent.responded).text(), 'ONLINE_HTML')
  assert.equal(cache.has('/nova-contrasenya'), false)

  sw.setFetchHandler(async () => { throw new TypeError('offline') })
  const offlineEvent = sw.makeFetchEvent('https://365.example.com/reptes/tetris', { mode: 'navigate' })
  onFetch(offlineEvent)
  assert.equal(await (await offlineEvent.responded).text(), 'SHELL')
})

test('Els recursos estàtics privats o no-store no entren a la memòria cau', async () => {
  const sw = loadSw([])
  const onFetch = sw.listeners.get('fetch')
  sw.setFetchHandler(async () => {
    const res = new Response('private-data', { status: 200, headers: { 'Cache-Control': 'private, no-store' } })
    Object.defineProperty(res, 'type', { value: 'basic' })
    return res
  })
  const event = sw.makeFetchEvent('https://365.example.com/assets/dynamic.js')
  onFetch(event)
  await event.responded
  assert.equal(sw.store.get('365-challenge-static-v2test')?.size ?? 0, 0)
})

test('Activació neteja versions antigues i SKIP_WAITING aplica la nova versió', async () => {
  const sw = loadSw()
  sw.store.set('365-challenge-static-v1old', new Map())
  sw.store.set('365-challenge-static-v2test', new Map())
  sw.store.set('unrelated-cache', new Map())

  let waitPromise
  sw.listeners.get('activate')({ waitUntil(p) { waitPromise = p } })
  await waitPromise
  assert.deepEqual(sw.deletedCaches, ['365-challenge-static-v1old'])
  assert.equal(sw.store.has('unrelated-cache'), true)
  assert.equal(sw.claimed, true)

  sw.listeners.get('message')({ data: { type: 'SKIP_WAITING' } })
  assert.equal(sw.skipWaitingCalled, true)
})

test('Detecta correctament el dispositiu per a instruccions d’instal·lació PWA', () => {
  const win = { matchMedia: () => ({ matches: false }) }
  assert.deepEqual(
    detectInstallDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', platform: 'iPhone' }, win),
    { platform: 'ios', isIosSafari: true, isStandalone: false },
  )
  assert.deepEqual(
    detectInstallDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) CriOS/130.0 Safari/604.1', platform: 'iPhone' }, win),
    { platform: 'ios', isIosSafari: false, isStandalone: false },
  )
  assert.deepEqual(
    detectInstallDevice({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 }, win),
    { platform: 'ios', isIosSafari: true, isStandalone: false },
  )
  assert.deepEqual(
    detectInstallDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130.0 Mobile Safari/537.36', platform: 'Linux armv8l' }, win),
    { platform: 'android', isIosSafari: false, isStandalone: false },
  )
  assert.equal(
    detectInstallDevice({ userAgent: 'Android', standalone: true }, win).isStandalone,
    true,
  )
})

test('Valida variables d’entorn de Supabase i rebutja claus privilegiades', () => {
  assert.deepEqual(
    parseSupabaseConfig({ VITE_SUPABASE_URL: 'https://demo.supabase.co/', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_ok' }),
    { url: 'https://demo.supabase.co', key: 'sb_publishable_ok' },
  )
  assert.throws(() => parseSupabaseConfig({ VITE_SUPABASE_URL: 'https://demo.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_bad' }))
  assert.throws(() => parseSupabaseConfig({ VITE_SUPABASE_URL: 'https://demo.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.legacy' }))
  assert.throws(() => parseSupabaseConfig({ VITE_SUPABASE_URL: 'ftp://demo.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_ok' }))
  assert.throws(() => parseSupabaseConfig({ VITE_SUPABASE_URL: 'no-url', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_ok' }))
})

test('Bloqueja el registre de resultats oficials sense connexió', async (t) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor)
    else delete globalThis.navigator
  })
  let called = false
  const client = { rpc() { called = true } }
  await assert.rejects(saveResult({ y: 2026, links: [] }, [], null, null, client), /connexió/)
  assert.equal(called, false)
})

test('Manifest PWA i vercel.json són vàlids i complets', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'public/manifest.webmanifest'), 'utf8'))
  assert.equal(manifest.lang, 'ca')
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.name, 'Communist Medal League')
  assert.equal(manifest.start_url, '/')
  assert.ok(manifest.theme_color)
  assert.ok(manifest.background_color)
  for (const purpose of ['any', 'maskable']) {
    for (const size of ['192x192', '512x512']) {
      assert.ok(manifest.icons.some((i) => i.purpose === purpose && i.sizes === size))
    }
  }
  for (const icon of manifest.icons) {
    assert.ok(existsSync(join(root, 'public', icon.src)), `Falta la icona ${icon.src}`)
  }
  assert.ok(existsSync(join(root, 'public/icons/apple-touch-icon.png')))
  assert.ok(existsSync(join(root, 'public/offline.html')))

  const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
  assert.equal(vercel.outputDirectory, 'dist')
  assert.ok(vercel.rewrites.some((r) => r.destination === '/index.html'))
  const swHeaders = vercel.headers.find((h) => h.source === '/sw.js')
  assert.ok(swHeaders.headers.some((h) => h.key === 'Cache-Control' && h.value.includes('must-revalidate')))
  const globalHeaders = vercel.headers.find((h) => h.source === '/(.*)')
  assert.ok(globalHeaders.headers.some((h) => h.key === 'X-Content-Type-Options' && h.value === 'nosniff'))
  assert.ok(globalHeaders.headers.some((h) => h.key === 'Content-Security-Policy'))
})
