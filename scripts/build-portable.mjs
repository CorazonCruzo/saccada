// A local preview for a phone without a server or a public deployment.
import { build } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const { output } = await build({
  mode: 'portable',
  publicDir: false,
  build: {
    write: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    rollupOptions: {
      input: 'src/main.tsx',
      output: { inlineDynamicImports: true },
    },
  },
})
const script = output.find(item => item.type === 'chunk' && item.isEntry)
const css = output.find(item => item.fileName.endsWith('.css'))
if (!script || !css || output.length !== 2) throw new Error('Expected one script and one stylesheet')
const icon = await readFile('public/favicon-32x32.png', 'base64')

const page = `<!doctype html>
<html lang="en" class="dark" translate="no">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#090b15">
<link rel="icon" type="image/png" href="data:image/png;base64,${icon}">
<title>Saccada</title>
<style>${css.source}</style>
</head>
<body><div id="root"></div>
<script type="module">${script.code.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>`
const atlantis = process.env.VITE_EDITION === 'atlantis'
const outputDir = atlantis ? 'sanctum.local' : 'dist'
await mkdir(outputDir, { recursive: true })
await writeFile(`${outputDir}/Saccada.html`, page)
console.log(`Saved ${outputDir}/Saccada.html`)

// Bundle both renderers from the player into the local flame comparison.
if (atlantis) {
  const file = 'docs/design/Fire.html'
  const { output } = await build({
    configFile: false,
    publicDir: false,
    build: {
      write: false,
      modulePreload: false,
      rollupOptions: { input: file, output: { inlineDynamicImports: true } },
    },
  })
  const script = output.find(item => item.type === 'chunk' && item.isEntry)
  if (!script) throw new Error('Missing flame comparison script')
  const study = await readFile(file, 'utf8')
  const standalone = study.replace(
    /<script type="module">[\s\S]*?<\/script>/,
    () => `<script type="module">${script.code.replace(/<\/script/gi, '<\\/script')}</script>`,
  )
  await writeFile(`${outputDir}/Fire.html`, standalone)
}

// Keep the type-only design study separate from the installed application.
if (process.argv.includes('--wordmark')) {
  const study = await readFile('docs/mobile/marks/wordmark.css', 'utf8')
  await writeFile(`${outputDir}/Wordmark.html`, page.replace('</head>', `<style>${study}</style></head>`))
  console.log(`Saved ${outputDir}/Wordmark.html`)
}
