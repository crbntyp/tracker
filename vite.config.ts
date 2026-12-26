import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The PHP in server/ ships next to the built front end. deploy.sh rsyncs dist/.
function phpBackend(): Plugin {
  const dist = join(import.meta.dirname, 'dist')
  return {
    name: 'php-backend',
    apply: 'build',
    buildStart() {
      // Emptied here, not by Vite: an old container's mount point sits at
      // dist/.env.php and can't be removed, which makes Vite's own clean fail.
      mkdirSync(dist, { recursive: true })
      for (const name of readdirSync(dist)) {
        if (name !== '.env.php') rmSync(join(dist, name), { recursive: true, force: true })
      }
    },
    closeBundle() {
      cpSync(join(import.meta.dirname, 'server'), dist, {
        recursive: true,
        filter: (from) => !/\.env|\.DS_Store/.test(from),
      })
      if (!existsSync(join(dist, '.htaccess'))) this.error('dist/.htaccess is missing')
    },
  }
}

// stts analytics. Only in the build: the tracker doesn't exist on localhost.
const analytics: Plugin = {
  name: 'stts',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'script', attrs: { src: '/stts/tracker/stts.min.js', 'data-site': 'trckr', defer: true }, injectTo: 'body' },
  ],
}

export default defineConfig({
  // The same path in dev and production, so there is one set of URLs to get right.
  base: '/trckr/',
  build: { emptyOutDir: false },
  plugins: [
    react(),
    phpBackend(),
    analytics,
    VitePWA({
      registerType: 'autoUpdate',
      // The name the old version registered, so this one takes over from it.
      filename: 'sw.js',
      manifestFilename: 'manifest.webmanifest',
      workbox: {
        // The app shell only. Entries are personal, so they are never cached.
        globPatterns: ['**/*.{js,css,html,woff2,png}'],
        navigateFallbackDenylist: [/\/auth\//, /\/api\//],
        cleanupOutdatedCaches: true,
        importScripts: ['clear-old-cache.js'],
      },
      manifest: {
        name: 'trckr',
        short_name: 'trckr',
        description: "Log your weight, see where it's heading.",
        start_url: '/trckr/',
        scope: '/trckr/',
        display: 'standalone',
        background_color: '#0a0908',
        theme_color: '#0a0908',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
    }),
  ],
  server: {
    host: '127.0.0.1',
    port: 5184,
    strictPort: true,
    proxy: {
      '/trckr/api': 'http://127.0.0.1:8011',
      '/trckr/auth': 'http://127.0.0.1:8011',
      '/dev/login.php': 'http://127.0.0.1:8011',
    },
  },
})
