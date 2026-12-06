import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // 'prompt' = the user chooses when to reload onto a new version, so an
      // update never wipes a half-filled donation/evidence form.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'MARRC Community Platform',
        short_name: 'MARRC',
        description:
          'Evidence repository, donation tracking and internal CRM for the Msunduzi Association of Residents, Ratepayers and Civics.',
        lang: 'en-ZA',
        start_url: '/dashboard',
        scope: '/',
        id: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f4f5f7',
        theme_color: '#1f7a4d',
        categories: ['productivity', 'business'],
        icons: [
          { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          { name: 'Evidence Repository', url: '/evidence', icons: [{ src: 'icons/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Donations', url: '/donations', icons: [{ src: 'icons/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'CRM Contacts', url: '/contacts', icons: [{ src: 'icons/pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Precache the built app shell (JS, CSS, HTML, icons).
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // SPA: any navigation falls back to index.html so deep links work offline.
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // POPIA: evidence, donor and contact data (and signed file URLs)
            // must never be written to the service-worker cache.
            urlPattern: /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-stylesheets' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    watch: {
      ignored: ['**/.vs/**', '**/node_modules/**', '**/.git/**'],
    },
  },
})
