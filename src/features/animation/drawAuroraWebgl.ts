import { getFireProgram, prepareFireViewport } from './fireWebglContext'

/**
 * WebGL2 GPU renderer for Aurora ("spire") — a unified, misty, ethereally
 * breathing celestial aurora entity. Soft anisotropic domain-warped northern-
 * lights veils rise and shimmer through a cohesive translucent nebular volume
 * in glacier emerald, aquamarine, deep sapphire, royal amethyst, and orchid
 * mist — dissolving seamlessly without hard glass edges, spikes, or worms.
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
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // C2 quintic smoothness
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
    p = m * p * 2.02 + vec2(7.3, -4.9);
    a *= 0.5;
  }
  return v;
}

// Chromatic-preserving soft filmic curve keeping jewel-rich northern-lights colors
vec3 jewelTone(vec3 x) {
  float peak = max(x.r, max(x.g, x.b));
  if (peak < 0.0001) return vec3(0.0);
  float mapped = (peak * (2.25 * peak + 0.05)) / (peak * (2.15 * peak + 0.64) + 0.14);
  vec3 chrom = x * (mapped / peak);
  float hot = smoothstep(0.95, 1.85, peak);
  return clamp(mix(chrom, vec3(0.92, 1.00, 0.98), hot * 0.20), 0.0, 1.0);
}

// Delicate distant stars twinkling softly behind the translucent aurora mist
vec3 subtleStars(vec2 uv, float t) {
  vec3 acc = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    vec2 p = rot2(t * (0.0035 + fl * 0.0025) * (layer == 0 ? 1.0 : -1.0)) * uv;
    float scale = layer == 0 ? 8.2 : 16.0;
    vec2 gv = p * scale;
    vec2 id = floor(gv);
    vec2 f = fract(gv) - 0.5;
    float rnd = hash21(id + fl * 47.3);
    if (rnd > 0.77) {
      vec2 off = (vec2(hash21(id + 13.7), hash21(id + 79.3)) - 0.5) * 0.64;
      float d = length(f - off);
      float twinkle = 0.55 + 0.45 * sin(t * (0.60 + rnd * 1.1) + rnd * 39.0);
      float dotCore = smoothstep(layer == 0 ? 0.036 : 0.024, 0.0, d);
      float halo = exp(-d * (19.0 + fl * 8.0)) * (0.26 - fl * 0.07);
      vec3 tint = rnd > 0.92
        ? vec3(0.54, 1.00, 0.96)
        : rnd > 0.85 ? vec3(1.00, 0.76, 0.98)
        : vec3(0.88, 0.95, 1.00);
      acc += tint * (dotCore * dotCore * 1.35 + halo) * twinkle * (1.0 - fl * 0.25);
    }
  }
  return acc;
}

/**
 * Misty, ascending northern-lights aura veil shaped gently around the unified
 * spherical volume:
 * - Anisotropic upward-stretched domain-warped FBM produces soft, smoky,
 *   luminous auroral curtains and vertical light whispers (zero worm tubes!)
 * - Real altitude emission spectrum: glacier emerald -> aquamarine -> royal
 *   amethyst -> ethereal orchid-rose as the mist rises softly upward
 */
vec3 auroraMistLayer(
  vec2 sp,
  float yAlt,
  float t,
  float seed,
  float tilt,
  float xFreq,
  float yStretch,
  float hueShift
) {
  vec2 p = rot2(tilt) * sp;
  // Gentle celestial arch curve so the misty curtains cradle the unified orb naturally
  p.y -= 0.14 * p.x * p.x;

  // Anisotropic coordinates: horizontal softness creates rising smoky aurora drapery
  vec2 a = vec2(p.x * xFreq, p.y * yStretch);

  // Slow billowing drift + upward breath of luminous polar mist
  vec2 q = vec2(
    fbm(a * vec2(0.85, 1.15) + vec2(t * 0.13 + seed * 3.1, -t * 0.19 + seed * 1.7)),
    fbm(a * vec2(0.75, 1.05) + vec2(-t * 0.11 + seed * 5.4, -t * 0.15 + seed * 2.9))
  );

  // Second warp builds delicate smoky auroral folds & soft luminous curtains
  vec2 w = vec2(
    fbm(a * vec2(1.25, 0.95) + q * vec2(1.65, 1.35) + vec2(t * 0.08, -t * 0.24 + seed)),
    fbm(a * vec2(1.05, 1.25) + q * vec2(1.45, 1.55) + vec2(-t * 0.09, -t * 0.18 + seed * 3.7))
  );

  // Fine misty vertical shimmer (soft auroral light-wisps breathing upward, never sharp stripes)
  float veil = fbm(a * vec2(1.55, 0.78) + w * vec2(1.85, 1.15) + vec2(0.0, -t * 0.22));
  float wisps = fbm(vec2(p.x * (xFreq * 2.55) + w.x * 2.2 - t * 0.12, p.y * 0.85 - t * 0.28 + seed * 4.2));

  // Soft misty glow density: pillowy luminous clouds + gentle ascending aurora wisps
  float cloud = smoothstep(0.24, 0.86, veil);
  float curtainGlow = pow(cloud, 1.28) * (0.46 + 0.84 * smoothstep(0.22, 0.86, wisps));

  // Slow traveling tide of light breathing peacefully across the mist
  float tide = 0.62 + 0.38 * sin(p.x * 2.4 - t * 0.42 + q.x * 2.6 + seed * 2.1);

  // Natural physical northern-lights altitude palette + gentle iridescent drift
  vec3 cEmerald  = vec3(0.03, 1.00, 0.68);
  vec3 cAqua     = vec3(0.07, 0.92, 1.00);
  vec3 cSapphire = vec3(0.14, 0.42, 0.98);
  vec3 cAmethyst = vec3(0.58, 0.24, 1.00);
  vec3 cOrchid   = vec3(0.98, 0.36, 0.86);

  float alt = clamp(yAlt * 0.54 + 0.48 + (q.y - 0.5) * 0.42 + (w.x - 0.5) * 0.26 + hueShift, 0.0, 1.0);
  vec3 col;
  if (alt < 0.34) {
    col = mix(cEmerald, cAqua, smoothstep(0.0, 0.34, alt));
  } else if (alt < 0.64) {
    col = mix(cAqua, mix(cSapphire, cAmethyst, 0.58), smoothstep(0.34, 0.64, alt));
  } else {
    col = mix(cAmethyst, cOrchid, smoothstep(0.64, 1.0, alt));
  }

  // Soft opal-emerald glow where the rising mist gathers brightest
  float gleam = smoothstep(0.62, 0.94, veil * wisps) * 0.34;
  col = mix(col, vec3(0.84, 1.00, 0.97), gleam);

  return col * curtainGlow * tide;
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  // Serene, hypnotic, meditative breath
  float t = uTime * 0.34;
  float breath = 0.5 + 0.5 * sin(uTime * 0.42);
  float orbR = 0.655 + 0.018 * breath;

  // Soft, organically breathing nebular silhouette (unified entity WITHOUT hard glass shell!)
  float mistEdge = (fbm(rot2(t * 0.04) * p * 2.6 + vec2(0.0, -t * 0.10)) - 0.5) * 0.16;
  float rn = r / orbR;

  // Smooth cohesive misty body + dreamy feathered dissolution into space (zero hard circle, zero spikes!)
  float entityBody = smoothstep(1.16, 0.42, rn + mistEdge * 0.72);
  float coreEnvelope = smoothstep(1.04, 0.24, rn + mistEdge * 0.45);
  float voidDepth = smoothstep(1.12, 0.34, rn + mistEdge * 0.48);

  // Subtle 3D spherical curvature so the rising northern-lights mist feels like ONE living 3D being
  vec2 np = p / max(orbR * 1.06, 1e-4);
  float n2 = dot(np, np);
  float nz = sqrt(max(0.0, 1.0 - min(0.99, n2)));

  vec2 spDeep = np / (0.88 + nz * 0.72);
  vec2 spMid  = np / (0.68 + nz * 0.86);
  vec2 spTop  = np / (0.54 + nz * 0.95);

  // ── 1. Velvet Deep Polar Night Core + Subtle Twinkling Stars ──────────
  vec3 deepSky = mix(
    vec3(0.003, 0.010, 0.032),
    vec3(0.010, 0.030, 0.068),
    smoothstep(1.05, 0.10, rn) * (0.45 + 0.55 * (p.y * 0.5 + 0.5))
  );
  vec3 stars = subtleStars(spDeep * 1.15, uTime * 0.65) * smoothstep(1.08, 0.22, rn);

  // ── 2. Three Layered Misty Northern-Lights Aura Flows ─────────────────
  // Layer 1 (deep atmospheric veil): broad sapphire-emerald-amethyst twilight mist
  vec3 mistDeep = auroraMistLayer(spDeep, p.y, t * 0.76, 1.3, -0.10, 1.75, 0.62, -0.06) * 0.82;

  // Layer 2 (hero northern-lights drapery): rich rising emerald-cyan-amethyst auroral curtains
  vec3 mistHero = auroraMistLayer(spMid, p.y, t * 1.00, 2.9, 0.08, 2.35, 0.72, 0.04) * 1.34;

  // Layer 3 (ethereal upper shimmer): airy, gossamer orchid-cyan-emerald foreground aurora breath
  vec3 mistAir  = auroraMistLayer(spTop, p.y, t * 1.22, 4.7, -0.05, 2.85, 0.58, 0.16) * 0.88;

  // Blend layers with gentle spherical depth so the entity reads as one luminous 3D cloud-being
  vec3 auroraVolume =
      mistDeep * (0.48 + 0.52 * nz)
    + mistHero * (0.44 + 0.56 * pow(nz, 0.45))
    + mistAir  * (0.42 + 0.58 * pow(1.0 - nz * 0.65, 0.7));

  // ── 3. Whisper-Soft Atmospheric Aura Rim (Nebular, NOT Hard Glass!) ───
  float ang = atan(p.y, p.x);
  float rimShift = 0.5 + 0.5 * sin(ang * 2.0 - t * 0.36 + mistEdge * 4.0);
  vec3 rimTint = mix(vec3(0.05, 0.98, 0.74), vec3(0.68, 0.30, 1.00), rimShift);
  // Broad, misty breathing halo softly embracing the outer curve of the entity
  float softCorona = exp(-pow((rn - 0.80 + mistEdge * 0.35) / 0.28, 2.0)) * smoothstep(1.36, 0.72, rn);
  vec3 mistyHalo = rimTint * softCorona * (0.34 + 0.14 * breath);

  // ── 4. Whisper-Soft Inner Luminescence (No Harsh Center Dot!) ─────────
  float heartBreath = 0.86 + 0.14 * breath;
  float heartCloud = exp(-rn * rn * 3.4) * heartBreath;
  float heartMist  = exp(-rn * rn * 14.0) * heartBreath;
  vec3 heartCol = mix(vec3(0.05, 1.00, 0.78), vec3(0.56, 0.36, 1.00), 0.5 + 0.5 * sin(t * 0.48)) * heartCloud * 0.24
                + vec3(0.76, 1.00, 0.96) * heartMist * 0.17;

  // Assemble cohesive misty aurora entity dissolving cleanly within the astrolabe aperture
  float portalFade = smoothstep(0.94, 0.54, r + mistEdge * 0.25);
  vec3 raw = (deepSky * voidDepth
    + stars * 1.22
    + auroraVolume * entityBody * 1.10
    + heartCol * coreEnvelope
    + mistyHalo) * portalFade;

  vec3 col = jewelTone(raw);

  // Preserve deep jewel northern-night contrast against the luminous ivory Dawn theme
  if (uDaylight > 0.5) {
    vec3 jewel = mix(vec3(0.005, 0.014, 0.052), col, 0.96);
    col = mix(col, jewel, voidDepth * 0.64);
  }

  float mistLuma = clamp(max(auroraVolume.r, max(auroraVolume.g, auroraVolume.b)) * entityBody * 0.95, 0.0, 1.0);
  float alpha = clamp(
    voidDepth * (0.90 + 0.06 * uDaylight)
      + mistLuma
      + softCorona * 0.52
      + length(stars) * 0.42,
    0.0,
    1.0
  ) * portalFade;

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
