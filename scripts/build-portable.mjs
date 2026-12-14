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
<meta name="theme-color" content="#0e0a1a">
<link rel="icon" type="image/png" href="data:image/png;base64,${icon}">
<title>Saccada</title>
<style>${css.source}</style>
</head>
<body><div id="root"></div>
<script type="module">${script.code.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>`
await mkdir('dist', { recursive: true })
await writeFile('dist/Saccada.html', page)
console.log('Saved dist/Saccada.html')

// Keep the type-only design study separate from the installed application.
if (process.argv.includes('--wordmark')) {
  const study = await readFile('docs/mobile/marks/wordmark.css', 'utf8')
  await writeFile('dist/Wordmark.html', page.replace('</head>', `<style>${study}</style></head>`))
  console.log('Saved dist/Wordmark.html')
}
