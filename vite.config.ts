/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'
import { existsSync } from 'node:fs'

const atlantis = process.env.VITE_EDITION === 'atlantis'

export default defineConfig(({ mode }) => ({
  define: {
    'import.meta.env.VITE_LOCAL_FACE_MODEL': mode !== 'portable' && existsSync('public/mediapipe/vision/face_landmarker.task'),
  },
  build: { outDir: atlantis ? 'sanctum.local' : 'dist' },
  plugins: [
    react(),
    tailwindcss(),
    mode !== 'portable' && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'favicon-32x32.png',
        'apple-touch-icon.png',
        'icon.svg',
      ],
      manifest: {
        name: 'Saccada — Eye Movement Practice',
        short_name: 'Saccada',
        description: 'Guided eye movement sessions with sound, haptics, and eye tracking',
        theme_color: '#090b15',
        background_color: '#090b15',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        // Only cache the artwork used in this edition. Standalone studies
        // must also open when the installed app controls the preview origin.
        globIgnores: ['mediapipe/**/*', atlantis ? '**/dial-*.webp' : '**/hall-*.webp'],
        navigateFallbackDenylist: [/^\/(Saccada|Fire|Patterns|Wordmark)\.html(?:\?|$)/, /^\/screens\//],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
}))
