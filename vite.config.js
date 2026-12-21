import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const PRECACHE_EXTENSIONS = new Set(['.js', '.css', '.html', '.webp', '.png', '.jpg', '.jpeg', '.svg', '.woff2', '.webmanifest'])

function collectStaticFiles(dir, rootDir = dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectStaticFiles(fullPath, rootDir))
    } else if (entry.isFile()) {
      const rel = relative(rootDir, fullPath).replaceAll('\\', '/')
      if (rel === 'sw.js' || rel === 'robots.txt' || rel.endsWith('.map')) continue
      if (PRECACHE_EXTENSIONS.has(extname(rel).toLowerCase())) {
        files.push(rel)
      }
    }
  }
  return files.sort()
}

function pwaServiceWorker() {
  let outDir = 'dist'
  return {
    name: 'the-365-pwa-sw',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    writeBundle() {
      const templatePath = resolve('src/sw.js')
      const template = readFileSync(templatePath, 'utf8')
      const staticFiles = collectStaticFiles(outDir)
      const hash = createHash('sha256').update(template)
      for (const file of staticFiles) {
        hash.update(file)
        hash.update(readFileSync(join(outDir, file)))
      }
      const version = hash.digest('hex').slice(0, 12)
      const precacheUrls = ['/', ...staticFiles.map((file) => `/${file}`)]
      const output = template
        .replace('__CACHE_VERSION__', version)
        .replace('__PRECACHE_URLS__', JSON.stringify(precacheUrls))
      writeFileSync(join(outDir, 'sw.js'), output, 'utf8')
    },
  }
}

function supabasePreconnect(supabaseUrl) {
  let origin = ''
  try {
    const parsed = new URL(supabaseUrl?.trim() || '')
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      origin = parsed.origin
    }
  } catch {
    origin = ''
  }
  return {
    name: 'the-365-supabase-preconnect',
    transformIndexHtml() {
      if (!origin) return []
      return [
        { tag: 'link', attrs: { rel: 'preconnect', href: origin, crossorigin: '' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'dns-prefetch', href: origin }, injectTo: 'head' },
      ]
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [
      react(),
      tailwindcss(),
      supabasePreconnect(env.VITE_SUPABASE_URL),
      pwaServiceWorker(),
    ],
    build: {
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/@supabase/')) return 'vendor-supabase'
            if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'vendor-react'
            if (id.includes('node_modules/lucide-react')) return 'vendor-icons'
          },
        },
      },
    },
  }
})
