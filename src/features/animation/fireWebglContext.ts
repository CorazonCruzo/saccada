import { getFireMaxTextureSize } from '@/shared/lib/deviceTier'

/**
 * Single shared WebGL2 context & offscreen canvas reused by Helios, Sun,
 * Aurora, and Candle shaders. Keeps GPU memory overhead to one small surface
 * (~1 MB VRAM) instead of allocating multiple WebGL contexts on mobile WebView.
 */

export const FULLSCREEN_QUAD_VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID & 1) * 2 - 1, ((gl_VertexID >> 1) & 1) * 2 - 1);
  vUv = pos;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`

export interface SharedFireGl {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  vao: WebGLVertexArrayObject | null
  programs: Map<string, WebGLProgram | null>
}

let shared: SharedFireGl | null | undefined

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function getSharedFireGl(): SharedFireGl | null {
  if (shared !== undefined) {
    if (shared && shared.gl.isContextLost()) {
      shared = null
    }
    return shared
  }
  if (typeof document === 'undefined') {
    shared = null
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) {
    shared = null
    return null
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    shared = null
  })
  canvas.addEventListener('webglcontextrestored', () => {
    shared = undefined
  })
  shared = {
    canvas,
    gl,
    vao: gl.createVertexArray(),
    programs: new Map(),
  }
  return shared
}

export function getFireProgram(key: string, fragSrc: string): { ctx: SharedFireGl; program: WebGLProgram } | null {
  const ctx = getSharedFireGl()
  if (!ctx) return null
  if (ctx.programs.has(key)) {
    const existing = ctx.programs.get(key)
    return existing ? { ctx, program: existing } : null
  }
  const { gl } = ctx
  const vs = compileShader(gl, gl.VERTEX_SHADER, FULLSCREEN_QUAD_VERT)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    ctx.programs.set(key, null)
    return null
  }
  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    ctx.programs.set(key, null)
    return null
  }
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    ctx.programs.set(key, null)
    return null
  }
  ctx.programs.set(key, program)
  return { ctx, program }
}

/** Resize the shared fire canvas cleanly within the device's texture budget. */
export function prepareFireViewport(ctx: SharedFireGl, cssSize: number): number {
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1
  const maxTex = getFireMaxTextureSize()
  const desired = Math.min(maxTex, Math.max(192, Math.round(cssSize * dpr)))
  const quantized = desired <= 256 ? 256 : desired <= 384 ? 384 : 512
  if (ctx.canvas.width !== quantized) {
    ctx.canvas.width = ctx.canvas.height = quantized
  }
  ctx.gl.viewport(0, 0, quantized, quantized)
  ctx.gl.clearColor(0, 0, 0, 0)
  ctx.gl.clear(ctx.gl.COLOR_BUFFER_BIT)
  return quantized
}
