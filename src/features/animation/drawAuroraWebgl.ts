import { getFireProgram, prepareFireViewport } from './fireWebglContext'

/**
 * WebGL2 GPU renderer for Aurora ("spire") — an otherworldly, jewel-deep
 * intergalactic aurora & liquid celestial silk portal sharing the single fire
 * WebGL2 context. Features slow-breathing 3D magnetic-folded gossamer ribbons
 * in bioluminescent emerald, sapphire, royal amethyst, orchid-rose, and opal
 * champagne-gold, Fresnel fold brightening, deep velvet spiral cosmos, and
 * razor-crisp JWST diffraction stars.
 */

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
    p = m * p * 2.04 + vec2(11.7, -6.9);
    a *= 0.5;
  }
  return v;
}

// Chromatic-preserving filmic rolloff: keeps jewel-rich emerald/amethyst/rose even in bright folds
vec3 jewelTone(vec3 x) {
  float peak = max(x.r, max(x.g, x.b));
  if (peak < 0.0001) return vec3(0.0);
  float mapped = (peak * (2.35 * peak + 0.04)) / (peak * (2.25 * peak + 0.62) + 0.14);
  vec3 chrom = x * (mapped / peak);
  // Gentle natural incandescence only at very highest energy knots (preserves color richness!)
  float hot = smoothstep(0.82, 1.55, peak);
  return clamp(mix(chrom, vec3(0.94, 0.99, 1.00), hot * 0.28), 0.0, 1.0);
}

// Pin-sharp 3-layer cosmic starfield with radiant 4-point JWST diffraction stars
vec3 starfield(vec2 uv, float t) {
  vec3 acc = vec3(0.0);
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float dir = layer == 1 ? -1.0 : 1.0;
    vec2 p = rot2(t * (0.007 + fl * 0.004) * dir) * uv;
    float scale = layer == 0 ? 6.8 : layer == 1 ? 13.5 : 22.5;
    vec2 gv = p * scale;
    vec2 id = floor(gv);
    vec2 f = fract(gv) - 0.5;
    float rnd = hash21(id + fl * 53.7);
    float thresh = layer == 0 ? 0.74 : layer == 1 ? 0.73 : 0.70;
    if (rnd > thresh) {
      vec2 off = (vec2(hash21(id + 13.7), hash21(id + 79.3)) - 0.5) * 0.66;
      vec2 df = f - off;
      float d = length(df);
      float twinkle = 0.56 + 0.44 * sin(t * (0.58 + rnd * 1.3) + rnd * 41.0);
      float core = smoothstep(layer == 0 ? 0.046 : layer == 1 ? 0.030 : 0.022, 0.0, d);
      float halo = exp(-d * (15.0 + fl * 7.0)) * (0.40 - fl * 0.09);

      float spike = 0.0;
      if (layer == 0 && rnd > 0.895) {
        vec2 sr = rot2(0.7854 + sin(t * 0.08) * 0.06) * df;
        float sx = exp(-abs(sr.y) * 82.0) * exp(-abs(sr.x) * 7.5);
        float sy = exp(-abs(sr.x) * 82.0) * exp(-abs(sr.y) * 7.5);
        spike = (sx + sy) * 1.10;
      }

      vec3 tint = rnd > 0.93
        ? vec3(0.48, 1.00, 0.96)
        : rnd > 0.86 ? vec3(1.00, 0.66, 0.98)
        : rnd > 0.80 ? vec3(1.00, 0.91, 0.72)
        : vec3(0.84, 0.92, 1.00);
      acc += tint * (core * core * 1.65 + halo + spike) * twinkle * (1.0 - fl * 0.24);
    }
  }
  return acc;
}

/**
 * Single sculptural 3D-folded celestial silk aurora ribbon:
 * - Curved magnetic-field spine with double domain-warped fluid drift
 * - Razor-crisp glowing lower ionization filament + gossamer streaming veil with fine plasma threads
 * - Physical Fresnel fold brightening where the silk ribbon curves edge-on along the sightline
 */
vec3 silkRibbon(
  vec2 p,
  float t,
  float seed,
  float angle,
  vec2 offset,
  float curv,
  float veilWidth,
  vec3 cEdge,
  vec3 cMid,
  vec3 cHigh
) {
  vec2 q = rot2(angle) * (p - offset);

  // Hypnotic slow organic flow along the ribbon spine
  float flow1 = fbm(vec2(q.x * 1.28 + t * 0.16 + seed * 3.7, q.y * 0.92 - t * 0.09 + seed * 1.9));
  float flow2 = fbm(vec2(q.x * 2.35 - t * 0.13 + flow1 * 1.45, q.y * 1.60 + t * 0.10 + seed * 5.3));

  float spine = curv * q.x * q.x
    + 0.18 * sin(q.x * (2.2 + seed * 0.16) + t * (0.28 + seed * 0.025) + seed * 2.9)
    + (flow1 - 0.5) * 0.46
    + (flow2 - 0.5) * 0.22;

  float spineDx = 2.0 * curv * q.x
    + 0.18 * (2.2 + seed * 0.16) * cos(q.x * (2.2 + seed * 0.16) + t * (0.28 + seed * 0.025) + seed * 2.9);
  float foldCaustic = 0.60 + 0.62 * clamp(abs(spineDx) * 1.15 + pow(flow2, 2.0) * 0.70, 0.0, 1.35);

  float dy = (q.y - spine) / veilWidth;

  // Razor-crisp incandescent ionization filament + delicate rising gossamer plasma veil
  float lowerCut = smoothstep(-0.045, 0.012, dy);
  float veil = exp(-max(0.0, dy) * 2.95) * smoothstep(1.42, 0.0, dy);
  float filamentCore = exp(-pow(dy / 0.022, 2.0));
  float filamentHalo = exp(-pow(dy / 0.075, 2.0));

  // Whisper-fine ionized plasma filaments rising along magnetic field lines
  float rayU = q.x * (19.0 + seed * 2.2) + flow1 * 9.8 + flow2 * 4.8 + sin(q.y * 2.4 - t * 0.24) * 0.7;
  float r1 = 0.5 + 0.5 * sin(rayU + t * 0.36);
  float r2 = 0.5 + 0.5 * sin(rayU * 1.91 - t * 0.28 + seed * 4.1);
  float r3 = 0.5 + 0.5 * sin(rayU * 3.37 + t * 0.22 + flow1 * 6.0);
  float rays = 0.14 + 0.86 * pow(r1 * 0.45 + r2 * 0.35 + r3 * 0.20, 1.80);

  // Slow traveling shimmer gliding through the silk
  float wave = 0.74 + 0.26 * sin(q.x * 3.2 - t * 0.62 + flow2 * 4.5);

  // Graceful tapered ends spanning generously across the cosmic aperture
  float span = exp(-pow(q.x / 0.72, 2.0)) * smoothstep(0.98, 0.24, length(q));

  float alt = clamp(dy * 1.18, 0.0, 1.0);
  vec3 col = alt < 0.40
    ? mix(cEdge, cMid, alt / 0.40)
    : mix(cMid, cHigh, (alt - 0.40) / 0.60);

  vec3 opalescent = mix(cEdge * 1.15 + vec3(0.25), vec3(1.00, 0.94, 0.88), clamp(flow2 * 0.65, 0.0, 0.65));
  vec3 veilRgb = col * lowerCut * veil * (0.36 + 1.08 * rays);
  vec3 edgeRgb = mix(cEdge, opalescent, 0.48) * filamentCore * (0.72 + 0.88 * rays)
               + cEdge * filamentHalo * 0.30 * (0.45 + 0.55 * rays);

  return (veilRgb + edgeRgb) * foldCaustic * wave * span;
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  // Dreamlike meditative cosmic drift — slower, weightless, endlessly evolving
  float t = uTime * 0.36;
  float breath = 0.5 + 0.5 * sin(uTime * 0.48);

  // Gentle gravitational lens bending distant stars & silk around the portal heart
  float pull = exp(-r * r * 3.9) * 0.070;
  vec2 lp = p * (1.0 - pull) + rot2(0.52) * p * pull * 0.34;
  // Subtle slow celestial counter-rotation so the whole living sculpture turns gracefully in zero-G
  vec2 silkP = rot2(sin(t * 0.22) * 0.16 + t * 0.035) * lp;

  // Clean feathered edge with zero dusty grey-lavender halo ring
  float edgeWarp = (fbm(rot2(t * 0.06) * p * 3.0) - 0.5) * 0.14;
  float portalMask = smoothstep(0.98, 0.38, r + edgeWarp * 0.48);
  float voidDisc = smoothstep(0.76, 0.28, r + edgeWarp * 0.28);

  // ── 1. Deep Velvet Cosmic Abyss + Distant Tilted Spiral Galaxy ─────────
  vec2 galUv = rot2(-0.44 + sin(t * 0.11) * 0.05) * lp;
  galUv.y *= 1.58;
  float gr = length(galUv);
  float gAng = atan(galUv.y, galUv.x);
  float swirl = gAng * 2.0 - log(max(0.030, gr)) * 4.2 - t * 0.13;
  float arms = pow(0.5 + 0.5 * sin(swirl), 2.8);
  float nebNoise = fbm(rot2(t * 0.035) * galUv * 3.3 + vec2(arms * 0.44, -t * 0.05));
  float dustLanes = smoothstep(0.30, 0.78, fbm(galUv * 5.0 - vec2(t * 0.025)));
  float galaxy = arms * exp(-gr * 2.55) * (0.28 + 0.96 * nebNoise) * (0.55 + 0.45 * dustLanes);

  // Pure obsidian-midnight & deep royal indigo space (velvety dark, zero muddy grey)
  vec3 abyss = mix(vec3(0.003, 0.006, 0.026), vec3(0.032, 0.006, 0.088), nebNoise * (1.0 - r * 0.35));
  vec3 galCol = mix(vec3(0.08, 0.46, 0.84), vec3(0.76, 0.18, 0.88), 0.5 + 0.5 * sin(swirl * 0.5 + nebNoise * 2.2));
  vec3 spaceCol = (abyss + galCol * galaxy * 0.95) * voidDisc;

  vec3 stars = starfield(lp, uTime * 0.80) * smoothstep(0.92, 0.16, r);

  // ── 2. Six Sculptural Jewel-Toned Interwoven Celestial Silk Ribbons ────
  vec3 silk = vec3(0.0);

  // Ribbon 1 (celestial orchid & royal violet crown): vivid magenta-rose-amethyst drapery
  silk += silkRibbon(
    silkP, t, 1.3, 0.42, vec2(-0.04, 0.16), -0.26, 0.44,
    vec3(0.96, 0.30, 0.88), vec3(0.62, 0.22, 1.00), vec3(0.24, 0.52, 1.00)
  ) * 0.98;

  // Ribbon 2 (hero bioluminescent glacier-emerald): iconic aurora emerald -> cyan -> sapphire
  silk += silkRibbon(
    silkP, t, 2.7, -0.20, vec2(0.02, -0.04), -0.22, 0.38,
    vec3(0.04, 1.00, 0.70), vec3(0.10, 0.84, 1.00), vec3(0.48, 0.24, 1.00)
  ) * 1.06;

  // Ribbon 3 (amethyst-rose counter-swirl): glowing ultraviolet & orchid silk weaving through center
  silk += silkRibbon(
    silkP, t, 4.1, 0.56, vec2(0.06, -0.14), 0.25, 0.36,
    vec3(0.74, 0.34, 1.00), vec3(1.00, 0.34, 0.82), vec3(0.26, 0.88, 1.00)
  ) * 0.94;

  // Ribbon 4 (lower glacier-aquamarine cradle): rising from below in electric mint & sapphire
  silk += silkRibbon(
    silkP, t, 5.6, -0.58, vec2(-0.08, -0.18), 0.30, 0.34,
    vec3(0.06, 0.98, 0.68), vec3(0.18, 0.90, 1.00), vec3(0.66, 0.26, 1.00)
  ) * 0.82;

  // Ribbon 5 (inverted deep sapphire & rose veil): graceful lower mirror fold
  silk += silkRibbon(
    silkP, t, 7.2, 2.84, vec2(0.02, -0.05), -0.24, 0.38,
    vec3(0.22, 0.78, 1.00), vec3(0.74, 0.24, 1.00), vec3(1.00, 0.36, 0.76)
  ) * 0.74;

  // Ribbon 6 (delicate opal champagne-gold stardust thread): echoes the golden astrolabe!
  silk += silkRibbon(
    silkP, t, 8.9, -0.12, vec2(0.0, 0.05), -0.18, 0.22,
    vec3(1.00, 0.86, 0.58), vec3(0.32, 0.98, 0.90), vec3(0.84, 0.40, 1.00)
  ) * 0.56;

  // ── 3. Whisper-Fine Iridescent Lens Arc + Serene Distant Pulsar Star ───
  float ang = atan(p.y, p.x);
  float haloWave = 0.5 + 0.5 * sin(ang * 2.0 - t * 0.40 + edgeWarp * 5.0);
  float haloRing = exp(-pow((r - 0.68 + edgeWarp * 0.14) / 0.032, 2.0)) * (0.24 + 0.76 * haloWave);
  vec3 haloCol = mix(
    vec3(0.08, 1.00, 0.82),
    vec3(0.96, 0.36, 0.92),
    0.5 + 0.5 * cos(ang * 2.0 + t * 0.28)
  );

  // Calm tiny crystalline astral star at center (meditative Trataka anchor without fogging the silk)
  float pulse = 0.84 + 0.16 * breath;
  float coreGlow = exp(-r * r * 42.0) * pulse;
  float corePin = exp(-r * r * 210.0) * pulse;
  vec2 sr = rot2(t * 0.07 + 0.7854) * p;
  float crossStar = (exp(-abs(sr.y) * 92.0) * exp(-abs(sr.x) * 8.5)
                   + exp(-abs(sr.x) * 92.0) * exp(-abs(sr.y) * 8.5)) * smoothstep(0.28, 0.0, r) * 0.62 * pulse;

  vec3 raw = spaceCol
    + stars * 1.48
    + silk * 1.12
    + haloCol * haloRing * 0.42
    + vec3(0.38, 0.96, 0.96) * coreGlow * 0.28
    + vec3(0.98, 0.99, 1.00) * (corePin * 0.92 + crossStar);

  vec3 col = jewelTone(raw);

  // Deep jewel midnight window against luminous ivory Dawn theme
  if (uDaylight > 0.5) {
    vec3 jewel = mix(vec3(0.012, 0.020, 0.082), col, 0.96);
    col = mix(col, jewel, smoothstep(0.80, 0.34, r) * 0.64);
  }

  float silkLuma = clamp(max(silk.r, max(silk.g, silk.b)) * 0.98, 0.0, 1.0);
  float alpha = clamp(
    voidDisc * (0.94 + 0.04 * uDaylight)
      + silkLuma * 0.96
      + haloRing * 0.38
      + coreGlow * 0.40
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
