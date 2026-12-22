import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const RES = path.resolve(process.cwd(), 'android/app/src/main/res')

/**
 * Atlantis astrolabe & glowing bindu launcher icon.
 * Safe zone for adaptive icons is the central 66% (radius ~170 on a 512 canvas).
 */
function astrolabeSvg({ withBackground, roundMask = false }) {
  const ticks = Array.from({ length: 36 }, (_, i) => {
    const deg = i * 10
    const len = i % 3 === 0 ? 15 : 8
    const stroke = i % 3 === 0 ? '#e4ba78' : '#7b684b'
    const width = i % 3 === 0 ? 2.8 : 1.6
    return `<line x1="256" y1="98" x2="256" y2="${98 + len}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" transform="rotate(${deg} 256 256)" />`
  }).join('\n    ')

  const clipStart = roundMask ? '<clipPath id="round"><circle cx="256" cy="256" r="244"/></clipPath><g clip-path="url(#round)">' : '<g>'
  const bg = withBackground
    ? `<rect width="512" height="512" fill="url(#obsidianBg)" />
       <circle cx="256" cy="256" r="215" fill="url(#ambientHalo)" opacity="0.55" />`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="obsidianBg" cx="50%" cy="46%" r="65%">
      <stop offset="0%" stop-color="#14232d" />
      <stop offset="60%" stop-color="#0b111b" />
      <stop offset="100%" stop-color="#070910" />
    </radialGradient>
    <radialGradient id="ambientHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#2ec4b6" stop-opacity="0.32" />
      <stop offset="55%" stop-color="#c4956a" stop-opacity="0.12" />
      <stop offset="100%" stop-color="#090b15" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="brassRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f2d39c" />
      <stop offset="48%" stop-color="#c6965d" />
      <stop offset="100%" stop-color="#7c5d37" />
    </linearGradient>
    <linearGradient id="tealOrbit" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#2ec4b6" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#8bf0e5" stop-opacity="0.45" />
    </linearGradient>
    <radialGradient id="binduOuter" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ff934f" stop-opacity="0.88" />
      <stop offset="42%" stop-color="#ff6b35" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#ff6b35" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="binduCore" cx="46%" cy="44%" r="54%">
      <stop offset="0%" stop-color="#fffdf8" />
      <stop offset="48%" stop-color="#ffd08a" />
      <stop offset="100%" stop-color="#ff6b35" />
    </radialGradient>
  </defs>
  ${clipStart}
    ${bg}
    <!-- Outer engraved astrolabe ring -->
    <circle cx="256" cy="256" r="158" fill="none" stroke="url(#brassRing)" stroke-width="5" opacity="0.92" />
    <circle cx="256" cy="256" r="142" fill="none" stroke="#2ec4b6" stroke-width="1.8" opacity="0.55" />
    ${ticks}

    <!-- Tilted armillary orbits -->
    <ellipse cx="256" cy="256" rx="134" ry="62" fill="none" stroke="url(#tealOrbit)" stroke-width="3.2" transform="rotate(-24 256 256)" />
    <ellipse cx="256" cy="256" rx="134" ry="62" fill="none" stroke="url(#brassRing)" stroke-width="2.4" opacity="0.72" transform="rotate(24 256 256)" />

    <!-- Cardinal diamond markers -->
    <polygon points="256,84 265,96 256,108 247,96" fill="#f3d49c" />
    <polygon points="256,404 265,416 256,428 247,416" fill="#c6965d" />
    <polygon points="84,256 96,247 108,256 96,265" fill="#2ec4b6" />
    <polygon points="404,256 416,247 428,256 416,265" fill="#2ec4b6" />

    <!-- Central glowing bindu -->
    <circle cx="256" cy="256" r="88" fill="url(#binduOuter)" />
    <circle cx="256" cy="256" r="34" fill="url(#binduCore)" />
  </g>
</svg>`
}

function splashSvg(width, height) {
  const minSide = Math.min(width, height)
  const emblem = Math.round(minSide * 0.42)
  const cx = Math.round(width / 2)
  const cy = Math.round(height / 2)
  const scale = emblem / 512
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="sBg" cx="50%" cy="46%" r="65%">
      <stop offset="0%" stop-color="#121e28" />
      <stop offset="65%" stop-color="#090b15" />
      <stop offset="100%" stop-color="#06080f" />
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#sBg)" />
  <g transform="translate(${cx - emblem / 2}, ${cy - emblem / 2}) scale(${scale})">
    ${astrolabeSvg({ withBackground: false }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}
  </g>
</svg>`
}

const MIPMAPS = [
  ['mipmap-mdpi', 48, 108],
  ['mipmap-hdpi', 72, 162],
  ['mipmap-xhdpi', 96, 216],
  ['mipmap-xxhdpi', 144, 324],
  ['mipmap-xxxhdpi', 192, 432],
]

const SPLASHES = [
  ['drawable', 480, 480],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
]

const fullBuf = Buffer.from(astrolabeSvg({ withBackground: true }))
const roundBuf = Buffer.from(astrolabeSvg({ withBackground: true, roundMask: true }))
const fgBuf = Buffer.from(astrolabeSvg({ withBackground: false }))

for (const [folder, legacySize, adaptiveSize] of MIPMAPS) {
  const dir = path.join(RES, folder)
  mkdirSync(dir, { recursive: true })
  await sharp(fullBuf).resize(legacySize, legacySize).png().toFile(path.join(dir, 'ic_launcher.png'))
  await sharp(roundBuf).resize(legacySize, legacySize).png().toFile(path.join(dir, 'ic_launcher_round.png'))
  await sharp(fgBuf).resize(adaptiveSize, adaptiveSize).png().toFile(path.join(dir, 'ic_launcher_foreground.png'))
}

for (const [folder, w, h] of SPLASHES) {
  const dir = path.join(RES, folder)
  mkdirSync(dir, { recursive: true })
  await sharp(Buffer.from(splashSvg(w, h))).png().toFile(path.join(dir, 'splash.png'))
}

// Crisp solid dark Atlantis adaptive background + Android 13+ monochrome themed vector icon
writeFileSync(path.join(RES, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#090b15</color>
</resources>
`)

mkdirSync(path.join(RES, 'drawable'), { recursive: true })
writeFileSync(path.join(RES, 'drawable/ic_launcher_monochrome.xml'), `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:pathData="M54,24 A30,30 0 1,1 53.99,24 Z"
        android:strokeWidth="2.8"
        android:strokeColor="#FFFFFF" />
    <path
        android:pathData="M29,54 Q54,36 79,54 Q54,72 29,54 Z"
        android:strokeWidth="2.4"
        android:strokeColor="#FFFFFF" />
    <path
        android:pathData="M54,46 A8,8 0 1,1 53.99,46 Z"
        android:fillColor="#FFFFFF" />
</vector>
`)

mkdirSync(path.join(RES, 'mipmap-anydpi-v26'), { recursive: true })
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`
writeFileSync(path.join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptiveXml)
writeFileSync(path.join(RES, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptiveXml)

// Also generate a preview PNG for visual inspection
await sharp(fullBuf).resize(512, 512).png().toFile(path.join(process.cwd(), 'public/pwa-512x512.png'))
await sharp(fullBuf).resize(192, 192).png().toFile(path.join(process.cwd(), 'public/pwa-192x192.png'))
await sharp(fullBuf).resize(180, 180).png().toFile(path.join(process.cwd(), 'public/apple-touch-icon.png'))

console.log('Generated Atlantis Android icons, monochrome vector, splash screens, and PWA icons.')
