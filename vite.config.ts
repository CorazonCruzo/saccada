/// <reference types="vitest" />
import { configDefaults, defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

const pkg = JSON.parse(readFileSync(path.resolve(__dirname, './package.json'), 'utf8')) as { version: string }

function gitShortCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev'
  } catch {
    return 'dev'
  }
}

const ANDROID_PUBLIC_ASSETS = ['favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png', 'icon.svg']

function copyAndroidPublic(outDir: string): Plugin {
  return {
    name: 'copy-android-public',
    closeBundle() {
      const targetDir = path.resolve(__dirname, outDir)
      mkdirSync(targetDir, { recursive: true })
      for (const file of ANDROID_PUBLIC_ASSETS) {
        const src = path.resolve(__dirname, 'public', file)
        if (existsSync(src)) copyFileSync(src, path.join(targetDir, file))
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const android = mode === 'android'
  const atlantis = process.env.VITE_EDITION === 'atlantis' || android
  const outDir = android ? 'dist-android' : atlantis ? 'sanctum.local' : 'dist'

  return {
    define: {
      'import.meta.env.VITE_LOCAL_FACE_MODEL': !android && mode !== 'portable' && existsSync('public/mediapipe/vision/face_landmarker.task'),
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
      'import.meta.env.VITE_APP_COMMIT': JSON.stringify(gitShortCommit()),
    },
    build: {
      outDir,
      copyPublicDir: !android,
    },
    plugins: [
      react(),
      tailwindcss(),
      android && copyAndroidPublic(outDir),
      mode !== 'portable' && !android && VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'icon.svg',
        ],
        manifest: {
          name: 'Saccada — Eye Movement & EMDR-style Practice',
          short_name: 'Saccada',
          description: 'Free, open-source eye movement practice with EMDR-style bilateral stimulation, sound, and haptics',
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
          navigateFallbackDenylist: [/^\/(Saccada|Fire|Patterns|Wordmark)\.html(?:\?|$)/, /^\/screens\//, /^\/(robots\.txt|sitemap\.xml)$/],
        },
      }),
    ],
    resolve: {
      alias: [
        ...(android
          ? [{ find: /^@\/features\/eye-tracking$/, replacement: path.resolve(__dirname, './src/features/eye-tracking/index.android.ts') }]
          : []),
        { find: '@', replacement: path.resolve(__dirname, './src') },
      ],
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // The portal is a separate program with its own runner: npm run test:portal.
      exclude: [...configDefaults.exclude, 'research-portal/**'],
    },
  }
})
