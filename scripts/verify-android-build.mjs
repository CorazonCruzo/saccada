import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DIST_DIR = path.join(ROOT, 'dist-android')
const MANIFEST_PATH = path.join(ROOT, 'android/app/src/main/AndroidManifest.xml')
const DATA_RULES_PATH = path.join(ROOT, 'android/app/src/main/res/xml/data_extraction_rules.xml')

const MAX_DIST_BYTES = 6 * 1024 * 1024 // 6 MB cap (without 42 MB MediaPipe)
const FORBIDDEN_FILENAMES = [/\.wasm$/i, /\.task$/i, /^sw\.js$/i, /^workbox-.*\.js$/i, /^registerSW\.js$/i, /mediapipe/i, /^robots\.txt$/i, /^sitemap\.xml$/i]
const FORBIDDEN_URLS = [
  'cdn.jsdelivr.net',
  'storage.googleapis.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'unpkg.com',
  'mediapipe/vision',
]

const errors = []

function walk(dir, results = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) walk(full, results)
    else results.push({ full, rel: path.relative(DIST_DIR, full), size: stat.size })
  }
  return results
}

if (!existsSync(DIST_DIR)) {
  errors.push('dist-android/ does not exist. Run "npm run build:android" first.')
} else {
  const files = walk(DIST_DIR)
  let totalBytes = 0

  for (const file of files) {
    totalBytes += file.size
    const base = path.basename(file.rel)
    for (const pattern of FORBIDDEN_FILENAMES) {
      if (pattern.test(file.rel) || pattern.test(base)) {
        errors.push(`Forbidden Android asset found: ${file.rel}`)
      }
    }

    if (/\.(js|css|html|json)$/i.test(file.rel)) {
      const content = readFileSync(file.full, 'utf8')
      for (const forbidden of FORBIDDEN_URLS) {
        if (content.includes(forbidden)) {
          errors.push(`Forbidden external/MediaPipe reference "${forbidden}" found in ${file.rel}`)
        }
      }
    }
  }

  if (totalBytes > MAX_DIST_BYTES) {
    errors.push(`dist-android/ is ${(totalBytes / 1024 / 1024).toFixed(2)} MB (limit: ${(MAX_DIST_BYTES / 1024 / 1024).toFixed(2)} MB)`)
  } else {
    console.log(`dist-android/ size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB (${files.length} files)`)
  }
}

if (!existsSync(MANIFEST_PATH)) {
  errors.push('android/app/src/main/AndroidManifest.xml not found.')
} else {
  const manifest = readFileSync(MANIFEST_PATH, 'utf8')
  if (!/android\.permission\.INTERNET[^>]*tools:node="remove"|tools:node="remove"[^>]*android\.permission\.INTERNET/.test(manifest)) {
    errors.push('AndroidManifest.xml must explicitly strip android.permission.INTERNET via tools:node="remove".')
  }
  if (!/android:allowBackup="false"/.test(manifest)) {
    errors.push('AndroidManifest.xml must set android:allowBackup="false".')
  }
  if (!/android:dataExtractionRules="@xml\/data_extraction_rules"/.test(manifest)) {
    errors.push('AndroidManifest.xml must set android:dataExtractionRules="@xml/data_extraction_rules".')
  }
}

if (!existsSync(DATA_RULES_PATH)) {
  errors.push('android/app/src/main/res/xml/data_extraction_rules.xml not found.')
}

if (errors.length > 0) {
  console.error('Android build verification FAILED:')
  for (const err of errors) console.error(`  - ${err}`)
  process.exit(1)
}

console.log('Android build verification PASSED (offline, zero-INTERNET manifest, no MediaPipe/SW/CDN).')
