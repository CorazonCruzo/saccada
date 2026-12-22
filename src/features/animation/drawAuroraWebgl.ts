/**
 * WebGL2 GPU renderer for Aurora ("spire") — an otherworldly, intergalactic
 * deep-space aurora & spiral nebula portal rendered at 512x512 @ 60 fps.
 *
 * Features:
 * - Deep cosmic void with distant spiral galaxy dust & 4-point diffraction stars,
 * - 5 crisp, high-contrast 3D silk aurora ribbons sweeping in curved galactic arcs
 *   with razor-luminous vertical magnetic-field plasma striations,
 * - Iridescent emerald-jade -> electric aquamarine -> royal ultraviolet -> nebula orchid
 *   ionization spectrum with opalescent folded crests,
 * - Organic cosmic wisps reaching softly across the astrolabe aperture (zero sticker edge).
 */

const VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID & 1) * 2 - 1, ((gl_VertexID >> 1) & 1) * 2 - 1);
  vUv = pos;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`

const FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uDaylight;

const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = m * p * 2.04 + vec2(11.3, -7.1);
    a *= 0.5;
  }
  return v;
}

// ACES-inspired filmic tonemap that preserves neon cosmic saturation
vec3 acesTone(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// Crisp twinkling cosmic starfield + subtle 4-point telescope diffraction spikes on hero stars
vec3 starfield(vec2 uv, float t) {
  vec3 stars = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    vec2 p = rot2(t * (0.022 + fl * 0.015) * (layer == 0 ? 1.0 : -1.0)) * uv;
    float scale = mix(7.5, 15.0, fl);
    vec2 gv = p * scale;
    vec2 id = floor(gv);
    vec2 f = fract(gv) - 0.5;
    float rnd = hash21(id + fl * 47.3);
    if (rnd > 0.72) {
      vec2 off = (vec2(hash21(id + 13.1), hash21(id + 71.7)) - 0.5) * 0.62;
      vec2 df = f - off;
      float d = length(df);
      float twinkle = 0.48 + 0.52 * sin(t * (1.3 + rnd * 3.1) + rnd * 50.0);
      float core = smoothstep(mix(0.052, 0.036, fl), 0.0, d);
      float halo = exp(-d * (14.0 + fl * 6.0)) * 0.42;

      // Delicate 4-point astronomical diffraction cross on the brightest stars!
      float spike = 0.0;
      if (layer == 0 && rnd > 0.90) {
        vec2 sr = rot2(0.7854) * df;
        float sx = exp(-abs(sr.y) * 58.0) * exp(-abs(sr.x) * 8.5);
        float sy = exp(-abs(sr.x) * 58.0) * exp(-abs(sr.y) * 8.5);
        spike = (sx + sy) * 0.78;
      }

      vec3 tint = rnd > 0.91
        ? vec3(0.58, 1.00, 0.96)
        : rnd > 0.83 ? vec3(0.95, 0.72, 1.00) : vec3(0.92, 0.96, 1.00);
      stars += tint * (core * core * 1.4 + halo + spike) * twinkle * (1.0 - fl * 0.28);
    }
  }
  return stars;
}

// Single crisp 3D folded cosmic silk aurora curtain with vertical ionized plasma rays
vec4 auroraCurtain(vec2 p, float t, float seed, float tiltAngle, float yOffset, float widthScale, vec3 colLow, vec3 colMid, vec3 colHigh) {
  vec2 q = rot2(tiltAngle) * p;
  q.y -= yOffset;

  // Serpentine galactic arc curving gracefully across the circular field
  float arch = -0.22 * q.x * q.x;
  float fold1 = 0.16 * sin(q.x * (3.1 + seed * 0.4) + t * (0.62 + seed * 0.08) + seed * 4.2);
  float fold2 = 0.085 * sin(q.x * 6.3 - t * 0.88 + seed * 7.1 + sin(q.x * 2.2 + t * 0.35));
  float warp = (fbm(vec2(q.x * 2.2 + t * 0.24 + seed * 3.0, q.y * 1.8 - t * 0.16)) - 0.5) * 0.22;

  float baseCurve = arch + fold1 + fold2 + warp;
  float dy = (q.y - baseCurve) / widthScale;

  // Signature real-aurora asymmetry: razor-crisp glowing lower ionization rim + silky ascending plasma veil!
  float lowerCut = smoothstep(-0.065, 0.015, dy);
  float veilDecay = exp(-max(0.0, dy) * 3.25) * smoothstep(1.1, 0.0, dy);
  float leadingEdge = exp(-pow(dy / 0.038, 2.0));

  // Sharp vertical ionized rays streaming upward along magnetic field lines!
  float rayX = q.x * (16.0 + seed * 3.5) + warp * 11.0 + sin(q.y * 2.2 - t * 0.5) * 1.2;
  float ray1 = 0.5 + 0.5 * sin(rayX + t * 0.9);
  float ray2 = 0.5 + 0.5 * sin(rayX * 1.83 - t * 1.35 + seed * 5.0);
  float rays = 0.22 + 0.78 * pow(ray1 * 0.58 + ray2 * 0.42, 1.85);
  // Subtle micro-shimmer climbing upward along the rays
  float climb = 0.78 + 0.22 * sin(dy * 14.0 - t * 2.4 + rayX * 0.3);

  // Horizontal span attenuation so ribbons taper gracefully like suspended cosmic silk
  float xFade = exp(-pow(q.x / 0.62, 2.0));

  float intensity = (lowerCut * veilDecay * (0.55 + 0.95 * rays) + leadingEdge * (0.65 + 0.9 * rays)) * climb * xFade;

  // Color progression from lower ionization edge upward into rarefied upper atmosphere
  float alt = clamp(dy * 1.45, 0.0, 1.0);
  vec3 c = alt < 0.45
    ? mix(colLow, colMid, alt / 0.45)
    : mix(colMid, colHigh, (alt - 0.45) / 0.55);
  // Incandescent opalescent rim where folds catch highest plasma density
  c = mix(c, vec3(0.88, 1.0, 0.97), clamp(leadingEdge * rays * 0.62, 0.0, 0.75));

  return vec4(c * intensity, clamp(intensity * 0.9, 0.0, 1.0));
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  float t = uTime * 0.72;

  // ── 1. Deep Intergalactic Portal Void + Swirling Distant Spiral Nebula ──
  // Organic uneven edge so aurora wisps breathe softly past the inner ring without hard circular clipping
  float edgeNoise = (fbm(rot2(t * 0.08) * p * 3.4) - 0.5) * 0.12;
  float portalMask = smoothstep(0.98, 0.44, r + edgeNoise * 0.5);
  float voidDisc = smoothstep(0.86, 0.34, r + edgeNoise * 0.35);

  // Tilted galactic spiral dust vortex turning majestically in deep space behind the aurora
  vec2 galUv = rot2(-0.38) * p;
  galUv.y *= 1.55; // tilted elliptical galactic plane
  float gr = length(galUv);
  float gAngle = atan(galUv.y, galUv.x);
  float spiralPhase = gAngle * 2.0 - log(max(0.04, gr)) * 3.6 - t * 0.16;
  float spiralArms = pow(0.5 + 0.5 * sin(spiralPhase), 2.2);
  float dustNoise = fbm(rot2(t * 0.04) * galUv * 3.2 + vec2(spiralArms * 0.45));
  float galaxy = spiralArms * exp(-gr * 2.8) * (0.45 + 0.85 * dustNoise);

  vec3 deepSpace = mix(vec3(0.012, 0.022, 0.068), vec3(0.065, 0.020, 0.145), dustNoise);
  vec3 nebulaGlow = mix(vec3(0.08, 0.48, 0.62), vec3(0.62, 0.18, 0.78), 0.5 + 0.5 * sin(spiralPhase * 0.5)) * galaxy * 0.95;
  vec3 spaceCol = (deepSpace + nebulaGlow) * voidDisc;

  // Crisp twinkling distant stars + 4-point diffraction stars
  vec3 stars = starfield(p, uTime) * smoothstep(0.88, 0.20, r);

  // ── 2. Five Crisp Layered 3D Cosmic Silk Aurora Curtains ────────────────
  vec3 auroraRgb = vec3(0.0);
  float auroraA = 0.0;

  // Curtain 1 (deep back): majestic cosmic violet & orchid-magenta high altitude veil
  vec4 c1 = auroraCurtain(
    p, t, 1.1, 0.24, 0.14, 0.52,
    vec3(0.28, 0.76, 1.00), vec3(0.56, 0.24, 1.00), vec3(0.96, 0.26, 0.76)
  );
  // Curtain 2 (mid-back): sweeping electric aquamarine & emerald galactic drapery
  vec4 c2 = auroraCurtain(
    p, t, 2.3, -0.18, -0.02, 0.44,
    vec3(0.08, 1.00, 0.68), vec3(0.16, 0.88, 1.00), vec3(0.52, 0.30, 0.98)
  );
  // Curtain 3 (hero center): vivid luminous jade-cyan-amethyst ribbon passing right through the heart!
  vec4 c3 = auroraCurtain(
    p, t, 3.7, 0.08, -0.16, 0.40,
    vec3(0.14, 1.00, 0.74), vec3(0.26, 0.94, 1.00), vec3(0.76, 0.32, 0.98)
  );
  // Curtain 4 (front-left diagonal): bright mint-turquoise ion stream with rose crest
  vec4 c4 = auroraCurtain(
    p, t, 5.2, -0.34, -0.26, 0.34,
    vec3(0.10, 0.98, 0.62), vec3(0.22, 0.95, 0.92), vec3(0.92, 0.36, 0.84)
  );
  // Curtain 5 (high ethereal wisp): delicate ultraviolet-teal crown arc
  vec4 c5 = auroraCurtain(
    p, t, 6.8, 0.32, 0.28, 0.38,
    vec3(0.32, 0.92, 1.00), vec3(0.72, 0.34, 1.00), vec3(1.00, 0.42, 0.78)
  );

  auroraRgb = c1.rgb * 0.72 + c2.rgb * 0.95 + c3.rgb * 1.18 + c4.rgb * 0.88 + c5.rgb * 0.65;
  auroraA = clamp(c1.a * 0.6 + c2.a * 0.75 + c3.a * 0.95 + c4.a * 0.72 + c5.a * 0.55, 0.0, 1.0);

  // ── 3. Calm Mysterious Galactic Core (Trataka Gaze Anchor) ─────────────
  float pulse = 0.90 + 0.10 * sin(uTime * 0.9);
  float coreHalo = exp(-r * r * 18.0) * pulse;
  float coreStar = exp(-r * r * 95.0) * pulse;
  // Subtle gravitational-lens iridescent ring hinting at an alien portal
  float lensRing = exp(-pow((r - 0.66) / 0.075, 2.0)) * (0.45 + 0.55 * sin(atan(p.y, p.x) * 3.0 - t * 0.6));
  vec3 lensCol = mix(vec3(0.14, 0.94, 0.84), vec3(0.78, 0.32, 0.96), 0.5 + 0.5 * cos(atan(p.y, p.x) * 2.0 + t * 0.4));

  vec3 raw = spaceCol
    + stars * 1.15
    + auroraRgb * 1.25
    + vec3(0.38, 1.00, 0.92) * coreHalo * 0.48
    + vec3(0.95, 0.99, 1.00) * coreStar * 0.72
    + lensCol * lensRing * 0.32;

  vec3 col = acesTone(raw);

  // Rich jewel-toned depth on sunlit Dawn theme so Aurora pops dramatically against ivory cream
  if (uDaylight > 0.5) {
    vec3 deepJewel = mix(vec3(0.03, 0.05, 0.14), col, 0.94);
    col = mix(col, deepJewel, smoothstep(0.84, 0.45, r) * 0.55);
  }

  float alpha = clamp(
    voidDisc * (0.86 + 0.12 * uDaylight) + auroraA * 0.95 + coreHalo * 0.5 + lensRing * 0.35 + length(stars) * 0.4,
    0.0,
    1.0
  ) * portalMask;

  fragColor = vec4(col, alpha);
}
`

interface AuroraGl {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  vao: WebGLVertexArrayObject | null
  uTime: WebGLUniformLocation | null
  uDaylight: WebGLUniformLocation | null
}

let cached: AuroraGl | null | undefined

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type)
  if (!s) return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

function getAuroraGl(): AuroraGl | null {
  if (cached !== undefined) {
    if (cached && cached.gl.isContextLost()) cached = null
    return cached
  }
  if (typeof document === 'undefined') {
    cached = null
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) {
    cached = null
    return null
  }
  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    cached = null
    return null
  }
  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    cached = null
    return null
  }
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    cached = null
    return null
  }
  cached = {
    canvas,
    gl,
    program,
    vao: gl.createVertexArray(),
    uTime: gl.getUniformLocation(program, 'uTime'),
    uDaylight: gl.getUniformLocation(program, 'uDaylight'),
  }
  return cached
}

export function hasWebglAurora(): boolean {
  return getAuroraGl() !== null
}

export function renderAuroraWebgl(size: number, time: number, daylight: boolean): HTMLCanvasElement | null {
  const ctx = getAuroraGl()
  if (!ctx) return null

  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1
  const target = Math.min(512, Math.max(192, Math.round(size * dpr)))
  const quantized = target <= 256 ? 256 : target <= 384 ? 384 : 512
  if (ctx.canvas.width !== quantized) {
    ctx.canvas.width = ctx.canvas.height = quantized
  }

  const { gl, program, vao } = ctx
  gl.viewport(0, 0, quantized, quantized)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(program)
  gl.bindVertexArray(vao)
  gl.uniform1f(ctx.uTime, time)
  gl.uniform1f(ctx.uDaylight, daylight ? 1 : 0)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  return ctx.canvas
}
