import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { forbidMockupInBuild, serveMockup } from './mockup/vite';
import path from 'node:path';
import { CATS_CACHE_NAME } from './src/lib/catsCacheName';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    mode === 'mockup' && serveMockup(),
    forbidMockupInBuild(),
    react(),
    {
      name: 'write-version-json',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null }),
        });
      },
    },
    VitePWA({
      registerType: 'prompt',
      // Phase 0 scope (see GitHub issue #5 resolution): app-shell precaching only.
      // No offline write queue, no background sync — failed mutations are retried
      // manually by the user re-triggering the TanStack Query mutation.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Cache-first with background revalidate so the cats list appears instantly
            // on repeat opens; the fresh response is stashed for next time, not pushed
            // back into the current render (see cat-care-sw-cache-first ticket 02).
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && url.pathname === '/api/v1/cat-care/cats',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: CATS_CACHE_NAME },
          },
        ],
      },
      manifest: {
        name: 'Cat Care',
        short_name: 'Cat Care',
        description: 'A personal health tracker for a cat’s bowel movements and weight.',
        theme_color: '#ea9f80',
        background_color: '#ea9f80',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'maskable-icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  server: {
    proxy:
      mode === 'mockup'
        ? undefined
        : { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:3005' },
  },
  resolve: {
    alias: {
      ...(mode === 'mockup' && {
        '@/drafts/history': path.resolve(__dirname, './mockup/drafts/history.tsx'),
      }),
      '@': path.resolve(__dirname, './src'),
    },
  },
}));
