import { getFireProgram, prepareFireViewport } from './fireWebglContext'

/**
 * WebGL2 GPU renderer for Aurora ("spire") — a transcendent, otherworldly
 * celestial auroral corona & polar cathedral of light. Grand, slow-breathing
 * sweeping curtains of crisp vertical organ-pipe light rays radiating upward
 * through bioluminescent emerald, glacial cyan, royal amethyst, and ethereal
 * orchid-rose into a deep velvet starry cosmos (zero wriggling tubes, zero fog).
 */

const FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uDaylight;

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
    p = m * p * 2.02 + vec2(9.7, -6.3);
    a *= 0.5;
  }
  return v;
}

// Smooth chromatic-preserving filmic tone curve keeping rich jewel saturation
vec3 jewelTone(vec3 x) {
  float peak = max(x.r, max(x.g, x.b));
  if (peak < 0.0001) return vec3(0.0);
  float mapped = (peak * (2.35 * peak + 0.04)) / (peak * (2.25 * peak + 0.62) + 0.14);
  vec3 chrom = x * (mapped / peak);
  float hot = smoothstep(0.88, 1.70, peak);
  return clamp(mix(chrom, vec3(0.93, 0.99, 1.00), hot * 0.24), 0.0, 1.0);
}

// Crisp multi-layer deep-space starfield with delicate 4-point JWST diffraction stars
vec3 starfield(vec2 uv, float t) {
  vec3 acc = vec3(0.0);
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    vec2 p = rot2(t * (0.0045 + fl * 0.0025) * (layer == 1 ? -1.0 : 1.0)) * uv;
    float scale = layer == 0 ? 6.8 : layer == 1 ? 13.8 : 23.5;
    vec2 gv = p * scale;
    vec2 id = floor(gv);
    vec2 f = fract(gv) - 0.5;
    float rnd = hash21(id + fl * 53.7);
    float thresh = layer == 0 ? 0.74 : layer == 1 ? 0.72 : 0.68;
    if (rnd > thresh) {
      vec2 off = (vec2(hash21(id + 13.7), hash21(id + 79.3)) - 0.5) * 0.66;
      vec2 df = f - off;
      float d = length(df);
      float twinkle = 0.60 + 0.40 * sin(t * (0.55 + rnd * 1.1) + rnd * 41.0);
      float core = smoothstep(layer == 0 ? 0.044 : layer == 1 ? 0.028 : 0.020, 0.0, d);
      float halo = exp(-d * (16.0 + fl * 7.0)) * (0.36 - fl * 0.08);

      float spike = 0.0;
      if (layer == 0 && rnd > 0.895) {
        vec2 sr = rot2(0.7854) * df;
        float sx = exp(-abs(sr.y) * 86.0) * exp(-abs(sr.x) * 7.8);
        float sy = exp(-abs(sr.x) * 86.0) * exp(-abs(sr.y) * 7.8);
        spike = (sx + sy) * 1.08;
      }

      vec3 tint = rnd > 0.93
        ? vec3(0.50, 1.00, 0.96)
        : rnd > 0.86 ? vec3(1.00, 0.70, 0.98)
        : rnd > 0.80 ? vec3(1.00, 0.92, 0.74)
        : vec3(0.85, 0.93, 1.00);
      acc += tint * (core * core * 1.65 + halo + spike) * twinkle * (1.0 - fl * 0.24);
    }
  }
  return acc;
}

/**
 * Grand celestial polar aurora curtain:
 * - Monumental, almost-still sweeping celestial arch (zero squirming/wriggling!)
 * - Crisp, luminous vertical organ-pipe rays fanning toward the upper corona zenith
 * - Smooth traveling luminosity waves breathing like harp strings of pure light
 * - Physical altitude emission spectrum: glacier emerald -> cyan -> amethyst -> rose-orchid
 */
vec3 polarCurtain(
  vec2 p,
  float t,
  float seed,
  float baseY,
  float archCurve,
  float rayHeight,
  float tilt,
  float rayDensity,
  vec3 colBase,
  vec3 colMid,
  vec3 colCrown
) {
  vec2 q = rot2(tilt) * p;

  // Monumental, serene sweeping polar horizon arc (glacial slow drift, zero worm wiggle!)
  float grandArc = baseY
    + archCurve * q.x * q.x
    + 0.055 * sin(q.x * 1.45 + t * 0.14 + seed * 2.7)
    + 0.025 * cos(q.x * 2.6 - t * 0.10 + seed * 4.9);

  float dy = q.y - grandArc;

  // Perspective ray convergence toward an overhead magnetic corona zenith at (0, 1.45)
  float converge = 1.0 / max(0.32, 1.0 - (q.y - baseY) * 0.52);
  float u = q.x * converge;

  // Crisp shimmering organ-pipe light rays (multi-scale vertical magnetic field filaments!)
  float drift = t * (0.12 + seed * 0.02);
  float macroEnv = smoothstep(0.16, 0.86, fbm(vec2(u * 2.1 - drift * 0.6 + seed * 3.1, seed * 1.9 + t * 0.03)));
  float ray1 = pow(0.5 + 0.5 * sin(u * rayDensity + fbm(vec2(u * 2.4 + drift * 0.5, seed)) * 3.8 - t * 0.34), 2.4);
  float ray2 = pow(0.5 + 0.5 * sin(u * rayDensity * 1.77 - drift * 0.9 + seed * 5.4), 3.0);
  float ray3 = pow(0.5 + 0.5 * sin(u * rayDensity * 2.95 + drift * 0.4 + seed * 8.1), 3.6);
  float shafts = 0.24 + 0.76 * clamp(ray1 * 0.58 + ray2 * 0.42 + ray3 * 0.30, 0.0, 1.35);

  // Subtle upward-streaming shimmer along each vertical shaft
  float shimmer = 0.80 + 0.20 * sin(dy * 7.5 - t * 0.95 + u * 4.0);

  // Traveling luminous harp-wave brightening different curtains softly in turn
  float tide = 0.48 + 0.52 * sin(u * 1.9 - t * 0.32 + seed * 2.4);

  // Real aurora vertical luminance profile:
  // Soft atmospheric foot -> vivid luminous lower band -> tall gossamer shafts fading into zenith
  float foot = smoothstep(-0.075, 0.035, dy);
  float rise = exp(-max(0.0, dy) / rayHeight) * smoothstep(rayHeight * 2.75, 0.0, dy);
  float brightBand = exp(-pow((dy - 0.025) / 0.068, 2.0)) * 0.92;

  // Altitude spectrum along the vertical shafts
  float alt = clamp((dy + 0.03) / (rayHeight * 1.45), 0.0, 1.0);
  vec3 c = alt < 0.38
    ? mix(colBase, colMid, smoothstep(0.0, 0.38, alt))
    : mix(colMid, colCrown, smoothstep(0.38, 1.0, alt));

  // Pearlescent luminous gleam where the vertical shafts ignite the lower band
  c = mix(c, vec3(0.86, 1.00, 0.96), clamp(brightBand * shafts * 0.38, 0.0, 0.50));

  float span = exp(-q.x * q.x * 1.68);
  float energy = (foot * rise * (0.35 + 1.15 * shafts) + brightBand * (0.45 + 0.95 * shafts))
               * (0.42 + 0.78 * macroEnv) * shimmer * tide * span;
  return c * energy;
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  // Meditative, serene, celestial pace
  float t = uTime * 0.52;
  float slowBreath = 0.5 + 0.5 * sin(uTime * 0.44);

  // Soft feathered aperture — dissolves cleanly inside the bronze astrolabe lens
  float edgeMist = (fbm(rot2(t * 0.035) * p * 2.8) - 0.5) * 0.11;
  float portalMask = smoothstep(0.90, 0.40, r + edgeMist * 0.38);
  float voidDisc = smoothstep(0.76, 0.28, r + edgeMist * 0.26);

  // ── 1. Velvet Deep Polar Cosmos + Delicate Milky Way Dust ──────────────
  float skyGrad = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 zenithCol  = vec3(0.003, 0.006, 0.026);
  vec3 horizonCol = vec3(0.008, 0.028, 0.068);
  vec3 sky = mix(horizonCol, zenithCol, pow(skyGrad, 0.72));

  // Subtle diagonal deep-space galactic dust lane behind the curtains
  vec2 mw = rot2(-0.58) * p;
  float mwBand = exp(-mw.y * mw.y * 5.8);
  float mwDust = fbm(mw * 3.6 + vec2(t * 0.018, -t * 0.012));
  vec3 mwCol = mix(vec3(0.08, 0.42, 0.76), vec3(0.62, 0.18, 0.84), fbm(mw * 6.0));
  sky += mwCol * mwBand * mwDust * 0.45;

  // Razor-crisp stars & JWST 4-point hero stars shining right through the aurora
  vec3 stars = starfield(p, uTime * 0.72) * smoothstep(0.93, 0.14, r);

  // ── 2. Three Majestic Shimmering Polar Aurora Borealis Curtains ────────
  // Curtain 1 (high cosmic crown): tall royal amethyst & ethereal orchid-rose shafts reaching zenith
  vec3 cCrown = polarCurtain(
    p, t, 1.2, -0.02, -0.26, 0.52, 0.07, 17.5,
    vec3(0.14, 0.84, 1.00),
    vec3(0.58, 0.24, 1.00),
    vec3(1.00, 0.30, 0.80)
  ) * 1.10;

  // Curtain 2 (hero cathedral curtain): electric glacier-emerald base streaming into cyan & deep violet rays
  vec3 cHero = polarCurtain(
    p, t, 2.8, -0.22, -0.34, 0.48, -0.05, 22.0,
    vec3(0.04, 1.00, 0.68),
    vec3(0.10, 0.88, 1.00),
    vec3(0.64, 0.26, 1.00)
  ) * 1.38;

  // Curtain 3 (ethereal low-horizon whisper): luminous aquamarine-gold-orchid foreground veil
  vec3 cFront = polarCurtain(
    p, t, 4.6, -0.36, -0.20, 0.36, 0.11, 26.5,
    vec3(0.12, 1.00, 0.80),
    vec3(0.46, 0.74, 1.00),
    vec3(0.98, 0.36, 0.86)
  ) * 0.92;

  // Delicate arctic-water shimmer along the very bottom arc of the lens
  float reflMask = smoothstep(-0.26, -0.60, p.y) * smoothstep(0.84, 0.36, r);
  float reflRipples = 0.55 + 0.45 * sin(p.y * 54.0 + t * 0.8 + noise2(p * 8.0) * 2.5);
  vec3 arcticMirror = mix(vec3(0.06, 0.92, 0.78), vec3(0.66, 0.28, 0.98), 0.5 + 0.5 * sin(p.x * 3.0 - t * 0.22))
    * reflMask * reflRipples * 0.32;

  vec3 aurora = cCrown + cHero + cFront + arcticMirror;

  // ── 3. Subtle Astral Rim & Serene Breathing Polaris Core ───────────────
  float ang = atan(p.y, p.x);
  float rimWave = 0.5 + 0.5 * sin(ang * 2.0 - t * 0.20 + edgeMist * 4.0);
  float rimArc = exp(-pow((r - 0.69 + edgeMist * 0.10) / 0.036, 2.0)) * (0.18 + 0.62 * rimWave);
  vec3 rimCol = mix(vec3(0.08, 1.00, 0.82), vec3(0.88, 0.34, 1.00), 0.5 + 0.5 * cos(ang * 2.0 + t * 0.16));

  // Calm tiny Polaris gaze star resting peacefully amidst the vertical light rays
  float pulse = 0.85 + 0.15 * slowBreath;
  float starHalo = exp(-r * r * 55.0) * pulse;
  float starPin  = exp(-r * r * 320.0) * pulse;
  vec2 sr = rot2(0.7854) * p;
  float starCross = (exp(-abs(sr.y) * 110.0) * exp(-abs(sr.x) * 10.0)
                   + exp(-abs(sr.x) * 110.0) * exp(-abs(sr.y) * 10.0)) * smoothstep(0.22, 0.0, r) * 0.62 * pulse;

  vec3 raw = sky * voidDisc
    + stars * 1.55
    + aurora * 1.16
    + rimCol * rimArc * 0.32
    + vec3(0.54, 1.00, 0.96) * starHalo * 0.20
    + vec3(0.98, 0.99, 1.00) * (starPin * 0.85 + starCross);

  vec3 col = jewelTone(raw);

  // Preserve deep polar night jewel contrast on sunlit Dawn theme
  if (uDaylight > 0.5) {
    vec3 jewel = mix(vec3(0.008, 0.015, 0.062), col, 0.96);
    col = mix(col, jewel, smoothstep(0.82, 0.34, r) * 0.68);
  }

  float auroraLuma = clamp(max(aurora.r, max(aurora.g, aurora.b)) * 0.95, 0.0, 1.0);
  float alpha = clamp(
    voidDisc * (0.94 + 0.04 * uDaylight)
      + auroraLuma * 0.95
      + rimArc * 0.32
      + starHalo * 0.32
      + length(stars) * 0.48,
    0.0,
    1.0
  ) * portalMask;

  fragColor = vec4(col * alpha, alpha);
}
`

interface AuroraUniforms {
  uTime: WebGLUniformLocation | null
  uDaylight: WebGLUniformLocation | null
}

let cachedProgram: WebGLProgram | null = null
let cachedUniforms: AuroraUniforms | null = null

function getAurora() {
  const entry = getFireProgram('aurora', FRAG)
  if (!entry) return null
  if (entry.program !== cachedProgram) {
    cachedProgram = entry.program
    const { gl } = entry.ctx
    cachedUniforms = {
      uTime: gl.getUniformLocation(entry.program, 'uTime'),
      uDaylight: gl.getUniformLocation(entry.program, 'uDaylight'),
    }
  }
  return { ...entry, uniforms: cachedUniforms! }
}

export function hasWebglAurora(): boolean {
  return getAurora() !== null
}

export function renderAuroraWebgl(size: number, time: number, daylight: boolean): HTMLCanvasElement | null {
  const entry = getAurora()
  if (!entry) return null

  prepareFireViewport(entry.ctx, size)
  const { gl, vao } = entry.ctx
  gl.useProgram(entry.program)
  gl.bindVertexArray(vao)
  gl.uniform1f(entry.uniforms.uTime, time)
  gl.uniform1f(entry.uniforms.uDaylight, daylight ? 1 : 0)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  return entry.ctx.canvas
}
