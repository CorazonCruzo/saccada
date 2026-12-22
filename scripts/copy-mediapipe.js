// Serve the same WASM version as tasks-vision, without a third-party script
// request during camera setup. The portable HTML uses the pinned CDN version.
import { cpSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const wasm = fileURLToPath(new URL('../node_modules/@mediapipe/tasks-vision/wasm', import.meta.url))
const target = fileURLToPath(new URL('../public/mediapipe/vision/wasm', import.meta.url))
cpSync(wasm, target, { recursive: true })
