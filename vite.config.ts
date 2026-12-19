import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

// Pull-request previews set PREVIEW=pr-<number>: their own data, name and colour, installable side by side.
const preview = process.env.PREVIEW ?? '';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Relative base so the same build works on GitHub Pages (/eduflow2/) and inside the Android app.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __PREVIEW__: JSON.stringify(preview) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: preview ? `EduFlow ${preview.toUpperCase()}` : 'EduFlow',
        short_name: preview ? `EduFlow ${preview.replace('pr-', '#')}` : 'EduFlow',
        description: 'לומדים, מתאמנים ומשחקים עם חבר שמח',
        lang: 'he',
        dir: 'rtl',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#EAF3FF',
        theme_color: preview ? '#FF7A1A' : '#5B3FD9',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Everything the app needs is precached, so it works fully offline after the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,mp3,ogg}'],
        navigateFallback: 'index.html',
        // Previews live under /pr-<n>/ inside the live app's scope: let them load their own page.
        navigateFallbackDenylist: [/\/pr-\d+\//],
        // A new version takes over right away (vite-plugin-pwa no longer adds these by itself).
        skipWaiting: true,
        clientsClaim: true
      }
    })
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}']
  }
});
