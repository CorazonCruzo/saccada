import { useEffect, useRef } from 'react'
import type { TrajectoryType } from '@/entities/pattern'
import type { BinduColorToken } from '@/shared/config/palette'
import { shouldEnableWebglHall } from '@/shared/lib/deviceTier'
import hallDarkUrl from './hall.webp'
import hallDawnUrl from './hall-dawn.webp'

interface HallWebglProps {
  tone: BinduColorToken
  fireStyle?: string
  trajectory: TrajectoryType
  patternId: string
  entering?: boolean
  active: boolean
  onReady?: (ready: boolean) => void
  onDegrade?: () => void
}

type RGB = [number, number, number]

interface HallPalette {
  primary: RGB
  secondary: RGB
}

const PALETTES: Record<BinduColorToken, HallPalette> = {
  saffron: { primary: [1.0, 0.72, 0.34], secondary: [0.30, 0.86, 0.80] },
  teal: { primary: [0.32, 0.89, 0.84], secondary: [0.95, 0.78, 0.48] },
  lotus: { primary: [0.95, 0.52, 0.68], secondary: [0.97, 0.80, 0.53] },
  indigo: { primary: [0.55, 0.64, 1.0], secondary: [0.35, 0.83, 0.86] },
}

const FIRE_PALETTES: Record<string, HallPalette> = {
  helios: { primary: [1.0, 0.70, 0.30], secondary: [0.26, 0.85, 0.79] },
  spire: { primary: [0.20, 0.96, 0.76], secondary: [0.64, 0.34, 1.0] },
  sun: { primary: [1.0, 0.64, 0.22], secondary: [1.0, 0.42, 0.14] },
  bonfire: { primary: [1.0, 0.54, 0.20], secondary: [0.96, 0.76, 0.36] },
  candle: { primary: [1.0, 0.76, 0.36], secondary: [0.28, 0.62, 0.96] },
}

function paletteFor(tone: BinduColorToken, fireStyle?: string): HallPalette {
  if (fireStyle && FIRE_PALETTES[fireStyle]) return FIRE_PALETTES[fireStyle]
  return PALETTES[tone]
}

const VERT_SRC = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID & 1) * 2 - 1, ((gl_VertexID >> 1) & 1) * 2 - 1);
  vUv = p * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(p, 0.0, 1.0);
}
`

/**
 * Full-bleed WebGL2 3D Living Sanctuary shader:
 * 1. Architectural 1-point corridor depth parallax occlusion (true 3D camera orbit).
 * 2. Real 3D perspective liquid water floor below the golden-ratio waterline (y = 0.618)
 *    with multi-octave rolling Gerstner/FBM wave normals, physical refraction of the
 *    flooded monolith reflections, interactive expanding ring ripples, and dynamic Fresnel
 *    starlight glints tinted to the active practice.
 * 3. Living carved stone energy veins detected directly from the hall gold channels
 *    (breathing vertically for fixation/meditation, sweeping bilaterally L <-> R for EMDR).
 * 4. Volumetric cathedral skylight shafts, 3D floating bokeh dust spores, smooth
 *    night <-> dawn theme crossfade, and 3D camera fly-through on portal entry.
 */
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uHallDark;
uniform sampler2D uHallDawn;
uniform float uTime;
uniform vec2 uRes;
uniform float uWidthScale; // matches --hall-width (1.0 desktop .. 1.44 mobile)
uniform vec2 uParallax;   // smoothed -1..1 pointer / gyroscope
uniform float uDaylight;  // 0 = obsidian night, 1 = sunlit dawn
uniform float uPortal;    // 0 = idle, 1 = 3D fly-through into practice
uniform float uBilateral; // 1 = bilateral L<->R wall energy wave, 0 = vertical breath
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform vec4 uRipples[6]; // xy = uv origin, z = startTime, w = strength

const float HORIZON = 0.618;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = rot * p * 2.04 + vec2(7.3, -4.1);
    a *= 0.5;
  }
  return v;
}

// Architectural 1-point corridor depth estimate for hall.webp / hall-dawn.webp:
// 1.0 = nearest foreground monoliths / close foreground water, 0.0 = far vanishing aperture.
float hallDepth(vec2 uv) {
  float dx = abs(uv.x - 0.5) * 2.0; // 0 center .. 1 side edges
  if (uv.y <= HORIZON) {
    // Stepped monolithic colonnade receding toward (0.5, HORIZON)
    float wall = smoothstep(0.14, 0.92, dx);
    float overhang = smoothstep(0.55, 0.0, uv.y) * smoothstep(0.28, 0.78, dx) * 0.25;
    return clamp(wall * 0.92 + overhang, 0.04, 1.0);
  }
  // Flooded floor depth grows from horizon (far) toward bottom (near)
  float floorNear = smoothstep(HORIZON, 1.0, uv.y);
  return clamp(mix(dx * 0.45, 1.0, pow(floorNear, 0.72)), 0.06, 1.0);
}

// Compute analytical 3D perspective water wave height + interactive ripples
float waterHeight(vec2 wp, vec2 screenUv, float t) {
  // Multi-directional perspective capillary + gentle temple swell waves
  float w1 = sin(wp.y * 5.2 - t * 1.45 + sin(wp.x * 1.3 + t * 0.4) * 0.8) * 0.32;
  float w2 = sin(wp.y * 9.8 + wp.x * 2.4 - t * 2.05) * 0.16;
  float w3 = sin(wp.y * 16.5 - wp.x * 3.1 - t * 2.65) * 0.08;
  float n = (fbm(vec2(wp.x * 1.15, wp.y * 2.1 - t * 0.42)) - 0.5) * 0.48;
  float h = w1 + w2 + w3 + n;

  // Interactive silky water swells ("подмахнули руками") projected gently on the 3D water plane
  for (int i = 0; i < 6; i++) {
    vec4 rp = uRipples[i];
    if (rp.w <= 0.001) continue;
    float age = t - rp.z;
    if (age < 0.0 || age > 6.5) continue;
    // Foreshorten Y so swells lie naturally flat on the 3D water plane
    vec2 diff = screenUv - rp.xy;
    diff.x *= uRes.x / max(1.0, uRes.y);
    diff.y *= 4.1;
    float dist = length(diff);
    float radius = age * 0.21;
    float attack = smoothstep(0.0, 0.52, age);
    float decay = exp(-age * 0.56);
    float packet = exp(-pow((dist - radius) * 5.2, 2.0));
    h += sin((dist - radius) * 16.5) * packet * attack * decay * rp.w * 0.46;
  }
  return h;
}

vec3 sampleHall(vec2 uv) {
  vec2 scaled = vec2((uv.x - 0.5) / max(1.0, uWidthScale) + 0.5, uv.y);
  vec2 cUv = clamp(scaled, vec2(0.002), vec2(0.998));
  vec3 darkCol = texture(uHallDark, cUv).rgb;
  if (uDaylight <= 0.002) return darkCol;
  vec3 dawnCol = texture(uHallDawn, cUv).rgb;
  if (uDaylight >= 0.998) return dawnCol;
  return mix(darkCol, dawnCol, uDaylight);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);

  // 3D Portal camera fly-through zoom toward the astrolabe vanishing center
  vec2 portalCenter = vec2(0.5, 0.42);
  float portalZoom = 1.0 + uPortal * 0.34;
  uv = portalCenter + (uv - portalCenter) / portalZoom;

  // Calm natural head-turn depth parallax (like floating chest-deep in temple water and looking around)
  float floatBreath = sin(uTime * 0.42) * 0.0024;
  vec2 camShift = vec2(uParallax.x * 0.024, uParallax.y * 0.0065 + floatBreath);
  vec2 pUv = uv;
  for (int i = 0; i < 3; i++) {
    float d = hallDepth(pUv);
    pUv = uv + camShift * (d - 0.35);
  }
  // Subtle edge inset so parallax never exposes texture border clamping
  pUv = (pUv - 0.5) * 0.968 + 0.5;

  // Water seeks gravitational level: rock-steady horizon with ultra-gentle breathing float
  float horizonY = HORIZON + floatBreath * 0.7;
  float waterMask = smoothstep(horizonY - 0.008, horizonY + 0.014, pUv.y);

  // ── 1. Upper Temple Monoliths + Living Carved Energy Veins ──────────────
  vec3 wallCol = sampleHall(pUv);

  // Detect the carved golden geometric veins embedded in the stone pillars
  float warmDelta = wallCol.r - wallCol.b;
  float luma = dot(wallCol, vec3(0.299, 0.587, 0.114));
  float veinMaskDark = smoothstep(0.08, 0.24, warmDelta) * smoothstep(0.14, 0.52, wallCol.r);
  float veinMaskDawn = smoothstep(0.16, 0.34, warmDelta) * smoothstep(0.68, 0.95, wallCol.r);
  float veinMask = mix(veinMaskDark, veinMaskDawn, uDaylight) * smoothstep(0.16, 0.36, abs(pUv.x - 0.5));

  // Subtle architectural restraint: tone down raw bright gold wall streaks in dark mode
  // so the monoliths read as wet brutalist stone in twilight mist, not glowing game art.
  float sideTame = smoothstep(0.24, 0.48, abs(pUv.x - 0.5)) * (1.0 - waterMask) * (1.0 - uDaylight);
  wallCol = mix(wallCol, wallCol * vec3(0.76, 0.82, 0.88), veinMask * sideTame * 0.42);

  // Living energy tide travelling quietly along the carved monolith circuits
  float sideSign = pUv.x < 0.5 ? -1.0 : 1.0;
  float verticalWave = 0.5 + 0.5 * sin(pUv.y * 12.0 + uTime * 1.15 - abs(pUv.x - 0.5) * 6.0);
  float bilateralWave = 0.5 + 0.5 * sin(uTime * 1.65 + sideSign * 1.5707963);
  float energyPulse = mix(verticalWave, bilateralWave, uBilateral);
  float sparkBand = pow(0.5 + 0.5 * sin(pUv.y * 22.0 + uTime * 2.1 * (1.0 - 0.35 * uBilateral)), 6.0);
  vec3 veinTint = mix(uPrimary, uSecondary, 0.35 + 0.45 * uBilateral);
  float veinBoost = (0.14 + 0.44 * energyPulse + 0.28 * sparkBand) * mix(0.46, 0.26, uDaylight);
  wallCol += veinMask * veinTint * veinBoost * (1.0 - waterMask);

  // ── 2. Real 3D Perspective Liquid Water Floor ───────────────────────────
  vec3 col = wallCol;
  if (waterMask > 0.001) {
    float wy = max(0.012, pUv.y - horizonY);
    float perspZ = 0.26 / wy; // real 1/z perspective water depth
    vec2 wp = vec2((pUv.x - 0.5) * aspect * perspZ * 0.9, perspZ);

    // Compute wave normal via finite differences in water space
    float eps = 0.035;
    float hC = waterHeight(wp, pUv, uTime);
    float hX = waterHeight(wp + vec2(eps, 0.0), pUv + vec2(0.003, 0.0), uTime);
    float hY = waterHeight(wp + vec2(0.0, eps), pUv + vec2(0.0, 0.002), uTime);
    vec2 grad = vec2(hX - hC, hY - hC) / eps;

    // Perspective-damped liquid refraction of the flooded hall reflection
    float nearFade = smoothstep(0.0, 0.35, wy);
    vec2 refractUv = pUv + vec2(grad.x * (0.0085 + 0.016 * nearFade), grad.y * (0.0035 + 0.009 * nearFade));

    // Slight chromatic dispersion along sharp ripple crests for glassy realism
    vec3 waterBase;
    waterBase.r = sampleHall(refractUv + vec2(grad.x * 0.0018, 0.0)).r;
    waterBase.g = sampleHall(refractUv).g;
    waterBase.b = sampleHall(refractUv - vec2(grad.x * 0.0018, 0.0)).b;

    // Also reflect the glowing wall veins dynamically into the moving water!
    float refVein = mix(
      smoothstep(0.08, 0.24, waterBase.r - waterBase.b) * smoothstep(0.12, 0.46, waterBase.r),
      smoothstep(0.16, 0.34, waterBase.r - waterBase.b) * smoothstep(0.62, 0.92, waterBase.r),
      uDaylight
    ) * smoothstep(0.18, 0.38, abs(refractUv.x - 0.5));
    waterBase += refVein * veinTint * (0.25 + 0.65 * energyPulse) * mix(0.75, 0.3, uDaylight);

    // Real-time liquid mirror reflection of the suspended astrolabe & active practice light
    float orbCenterX = 0.5 + uParallax.x * 0.022;
    float colWidth = 0.048 + wy * 0.36;
    float distCenter = (pUv.x - orbCenterX + grad.x * (0.028 + wy * 0.055)) / colWidth;
    float mirrorColumn = exp(-distCenter * distCenter * 2.1) * exp(-wy * 2.4);

    // Crisp Fresnel specular sparkles riding the moving wave crests!
    vec3 N = normalize(vec3(-grad.x * 0.32, 1.0, -grad.y * 0.42));
    vec3 V = normalize(vec3((pUv.x - 0.5) * 0.5, 0.28 + wy * 0.55, 1.0));
    vec3 L = normalize(vec3((orbCenterX - pUv.x) * 0.85, 0.34, -0.9));
    vec3 H = normalize(L + V);
    float spec = pow(max(0.0, dot(N, H)), 28.0) * (0.4 + 0.6 * mirrorColumn);
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);

    // Subtle liquid refraction + Fresnel catch (no harsh synthetic neon ring lines!)
    float rippleCatch = smoothstep(0.35, 1.15, abs(hC)) * smoothstep(0.0, 0.12, wy) * (1.0 - smoothstep(0.28, 0.46, wy));

    vec3 reflectionTint = mix(uPrimary, uSecondary, clamp(abs(distCenter) * 0.75 + wy * 1.2, 0.0, 1.0));
    float waterIntensity = mix(1.0, 0.58, uDaylight);
    waterBase += reflectionTint * mirrorColumn * 0.34 * waterIntensity;
    waterBase += mix(vec3(1.0, 0.96, 0.86), uPrimary, 0.45) * spec * 0.88 * waterIntensity;
    waterBase += mix(uSecondary, uPrimary, 0.35) * fresnel * 0.14 * (0.5 + 0.5 * sin(wp.y * 4.0 - uTime)) * waterIntensity;
    waterBase += mix(uSecondary, vec3(1.0, 0.95, 0.82), 0.35) * rippleCatch * 0.08 * waterIntensity;

    // Soft luminous mist ribbon hugging the horizon waterline
    float mist = exp(-pow((pUv.y - horizonY) / 0.036, 2.0)) * exp(-pow((pUv.x - 0.5) / 0.42, 2.0));
    waterBase += mix(uSecondary, uPrimary, 0.38) * mist * mix(0.22, 0.16, uDaylight);

    col = mix(wallCol, waterBase, waterMask);
  }

  // ── 3. Volumetric Cathedral Skylight Rays + Practice Aura ───────────────
  vec2 orbUv = vec2(0.5 + uParallax.x * 0.025, 0.37 + uParallax.y * 0.015);
  vec2 dOrb = (uv - orbUv) * vec2(aspect, 1.0);
  float orbDist = length(dOrb);

  // Breathing reactive aura cast onto the temple vault behind the astrolabe
  float breathe = 0.88 + 0.12 * sin(uTime * 0.75);
  float aura = exp(-orbDist * orbDist * 5.2) * breathe;
  col += mix(uPrimary, uSecondary, smoothstep(0.12, 0.55, orbDist)) * aura * mix(0.24, 0.16, uDaylight);

  // Smooth volumetric god rays fanning down from the upper sanctuary skylight
  vec2 skyOrigin = vec2(0.5 - uParallax.x * 0.03, -0.18);
  vec2 toSky = uv - skyOrigin;
  float rayAngle = atan(toSky.x * aspect, max(0.01, toSky.y));
  float rayPattern = 0.5 + 0.5 * sin(rayAngle * 7.5 + sin(uTime * 0.22) * 0.55);
  float rayPattern2 = 0.5 + 0.5 * sin(rayAngle * 13.0 - uTime * 0.16 + 1.4);
  float rays = pow(rayPattern * 0.65 + rayPattern2 * 0.35, 2.4);
  float rayCone = exp(-rayAngle * rayAngle * 2.8) * smoothstep(0.0, 0.22, uv.y) * (1.0 - smoothstep(0.52, 0.88, uv.y));
  col += mix(uSecondary, uPrimary, 0.42) * rays * rayCone * mix(0.17, 0.20, uDaylight);

  // ── 4. 3D Parallax Depth-Layered Floating Light Spores ──────────────────
  vec3 sporeAcc = vec3(0.0);
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float zDepth = 0.35 + fl * 0.32; // far -> near
    float scale = mix(15.0, 7.5, fl / 2.0);
    vec2 spUv = vec2(uv.x * aspect, uv.y) * scale;
    spUv += vec2(uParallax.x * zDepth * 1.1, uParallax.y * zDepth * 0.65);
    spUv.y += uTime * (0.14 + fl * 0.09);
    spUv.x += sin(uTime * 0.35 + fl * 2.1 + floor(spUv.y) * 0.7) * 0.18;

    vec2 cell = floor(spUv);
    vec2 local = fract(spUv) - 0.5;
    float rnd = hash21(cell + fl * 31.7);
    if (rnd > 0.74) {
      vec2 offset = (vec2(hash21(cell + 11.3), hash21(cell + 27.9)) - 0.5) * 0.58;
      float d = length(local - offset);
      float rad = mix(0.055, 0.105, fl / 2.0);
      float twinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (1.1 + rnd * 1.6) + rnd * 25.0));
      float glow = smoothstep(rad, 0.0, d);
      glow *= glow;
      vec3 spCol = rnd > 0.86 ? uPrimary : uSecondary;
      sporeAcc += spCol * glow * twinkle * (0.28 + 0.42 * zDepth);
    }
  }
  float sporeFade = smoothstep(0.02, 0.16, uv.y) * (1.0 - smoothstep(0.72, 0.96, uv.y));
  col += sporeAcc * sporeFade * mix(0.95, 0.55, uDaylight);

  // ── 5. Graceful Sanctuary Framing & Canvas Integration Gradients ────────
  // Seamless top masthead readability + bottom blend into page canvas
  vec3 darkCanvas = vec3(0.031, 0.055, 0.075);  // #080e13
  vec3 lightCanvas = vec3(0.961, 0.945, 0.910); // #f5f1e8
  vec3 canvasCol = mix(darkCanvas, lightCanvas, uDaylight);

  // Subtle side atmospheric vignette & cinema micro-grain for editorial photographic depth
  float sideVignette = smoothstep(0.32, 0.56, abs(vUv.x - 0.5)) * (1.0 - smoothstep(0.62, 0.96, vUv.y));
  col = mix(col, canvasCol, sideVignette * mix(0.36, 0.14, uDaylight));

  float topShade = smoothstep(0.22, 0.0, vUv.y);
  col = mix(col, mix(vec3(0.02, 0.039, 0.051), vec3(1.0, 0.953, 0.871), uDaylight), topShade * 0.78);

  // Subtle dark/light backdrop pocket behind the title TRATAKA for crisp typography
  vec2 titleD = (vUv - vec2(0.5, 0.78)) / vec2(0.28, 0.20);
  float titlePocket = exp(-dot(titleD, titleD) * 1.45);
  col = mix(col, canvasCol, titlePocket * mix(0.74, 0.72, uDaylight));

  // Seamless fade into the page canvas at the bottom of the hall
  float bottomFade = smoothstep(0.62, 0.99, vUv.y);
  col = mix(col, canvasCol, pow(bottomFade, 1.35));

  // Whisper-subtle organic film micro-grain (eliminates digital banding in gradients)
  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 0.13) * 100.0) - 0.5) * 0.014;
  col = clamp(col + grain, 0.0, 1.0);

  // Portal immersion dim when diving into practice
  col *= mix(1.0, 0.24, uPortal);

  fragColor = vec4(col, 1.0);
}
`

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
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

function loadTexture(
  gl: WebGL2RenderingContext,
  unit: number,
  url: string,
  isDisposed: () => boolean,
  onLoaded: () => void,
): { tex: WebGLTexture | null; cancel: () => void } {
  const tex = gl.createTexture()
  if (!tex) return { tex: null, cancel: () => {} }
  gl.activeTexture(unit)
  gl.bindTexture(gl.TEXTURE_2D, tex)
  // 1x1 obsidian placeholder until decoded
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 14, 19, 255]))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  const img = new Image()
  img.decoding = 'async'
  img.onload = () => {
    if (isDisposed() || gl.isContextLost()) return
    gl.activeTexture(unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    onLoaded()
  }
  img.src = url
  return {
    tex,
    cancel: () => {
      img.onload = null
      img.onerror = null
    },
  }
}

interface Ripple {
  x: number
  y: number
  t: number
  strength: number
}

/**
 * Full-bleed WebGL2 living 3D Atlantis temple background.
 * Replaces static hall.webp with depth-parallaxed architecture, living carved wall
 * veins, and real-time perspective liquid water with interactive ripples.
 */
export function HallWebgl({
  tone,
  fireStyle,
  trajectory,
  patternId,
  entering = false,
  active,
  onReady,
  onDegrade,
}: HallWebglProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const targetRef = useRef<HallPalette>(paletteFor(tone, fireStyle))
  const bilateralRef = useRef(trajectory === 'horizontal' || trajectory === 'diagonal' ? 1 : 0)
  const enteringRef = useRef(entering)
  const readyCbRef = useRef(onReady)
  const degradeCbRef = useRef(onDegrade)
  const ripplesRef = useRef<Ripple[]>([])
  const rippleCursorRef = useRef(0)
  const clockRef = useRef(0)

  const pushRipple = (x: number, y: number, strength: number) => {
    const idx = rippleCursorRef.current % 6
    rippleCursorRef.current++
    ripplesRef.current[idx] = { x, y, t: clockRef.current, strength }
  }

  useEffect(() => {
    readyCbRef.current = onReady
    degradeCbRef.current = onDegrade
  }, [onReady, onDegrade])

  useEffect(() => {
    targetRef.current = paletteFor(tone, fireStyle)
    bilateralRef.current = trajectory === 'horizontal' || trajectory === 'diagonal' ? 1 : 0
    // Send one soft, unhurried water swell across the hall when turning the astrolabe
    pushRipple(0.5, 0.65, 0.72)
  }, [tone, fireStyle, trajectory, patternId])

  useEffect(() => {
    enteringRef.current = entering
    if (entering) pushRipple(0.5, 0.65, 0.95)
  }, [entering])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !active || !shouldEnableWebglHall()) {
      readyCbRef.current?.(false)
      return
    }

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    })
    if (!gl) {
      readyCbRef.current?.(false)
      return
    }

    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs)
      if (fs) gl.deleteShader(fs)
      readyCbRef.current?.(false)
      return
    }

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      readyCbRef.current?.(false)
      return
    }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      readyCbRef.current?.(false)
      return
    }

    const vao = gl.createVertexArray()
    const uHallDark = gl.getUniformLocation(program, 'uHallDark')
    const uHallDawn = gl.getUniformLocation(program, 'uHallDawn')
    const uTime = gl.getUniformLocation(program, 'uTime')
    const uRes = gl.getUniformLocation(program, 'uRes')
    const uWidthScale = gl.getUniformLocation(program, 'uWidthScale')
    const uParallax = gl.getUniformLocation(program, 'uParallax')
    const uDaylight = gl.getUniformLocation(program, 'uDaylight')
    const uPortal = gl.getUniformLocation(program, 'uPortal')
    const uBilateral = gl.getUniformLocation(program, 'uBilateral')
    const uPrimary = gl.getUniformLocation(program, 'uPrimary')
    const uSecondary = gl.getUniformLocation(program, 'uSecondary')
    const uRipples = gl.getUniformLocation(program, 'uRipples')

    let disposed = false
    let darkLoaded = false
    let dawnLoaded = false
    let signalledReady = false
    let darkHandle: { tex: WebGLTexture | null; cancel: () => void } | null = null
    let dawnHandle: { tex: WebGLTexture | null; cancel: () => void } | null = null

    const checkReady = () => {
      if (disposed) return
      const daylightNow = document.documentElement.classList.contains('light')
      if (!signalledReady && ((daylightNow && dawnLoaded) || (!daylightNow && darkLoaded))) {
        signalledReady = true
        readyCbRef.current?.(true)
      }
    }

    // Lazy-load ONLY the active theme texture on boot (saves ~256 KB download & 50% VRAM!)
    const ensureDark = () => {
      if (darkHandle) return
      darkHandle = loadTexture(gl, gl.TEXTURE0, hallDarkUrl, () => disposed, () => {
        darkLoaded = true
        checkReady()
      })
    }
    const ensureDawn = () => {
      if (dawnHandle) return
      dawnHandle = loadTexture(gl, gl.TEXTURE1, hallDawnUrl, () => disposed, () => {
        dawnLoaded = true
        checkReady()
      })
    }
    if (document.documentElement.classList.contains('light')) ensureDawn()
    else ensureDark()

    const host = canvas.closest<HTMLElement>('.quick-practice')
    let width = 1
    let height = 1
    let widthScale = 1
    let resFactor = 1.0
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25) * resFactor
      const scale = rect.width * dpr > 1280 ? 1280 / Math.max(1, rect.width) : dpr
      width = Math.max(1, Math.round(rect.width * scale))
      height = Math.max(1, Math.round(rect.height * scale))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      const rawW = host ? getComputedStyle(host).getPropertyValue('--hall-width').trim() : '100%'
      const parsed = parseFloat(rawW)
      widthScale = Number.isFinite(parsed) && parsed >= 100 ? parsed / 100 : 1
    }
    resize()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    ro?.observe(canvas)

    // Gentle fluid hand-brush swells when gliding over the water or tapping
    let lastTrailAt = 0
    let lastTrailX = -999
    let lastTrailY = -999
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const now = performance.now()
      if (now - lastTrailAt < 380) return
      if (Math.hypot(e.clientX - lastTrailX, e.clientY - lastTrailY) < 28) return
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const nx = (e.clientX - rect.left) / rect.width
      const ny = (e.clientY - rect.top) / rect.height
      if (nx < 0 || nx > 1 || ny < 0.60 || ny > 1) return
      lastTrailAt = now
      lastTrailX = e.clientX
      lastTrailY = e.clientY
      pushRipple(nx, Math.max(0.64, ny), 0.38)
    }
    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const nx = (e.clientX - rect.left) / rect.width
      const ny = (e.clientY - rect.top) / rect.height
      if (nx < 0 || nx > 1 || ny < 0.45 || ny > 1) return
      pushRipple(nx, Math.max(0.64, ny), 0.68)
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })

    const curPrimary: RGB = [...targetRef.current.primary]
    const curSecondary: RGB = [...targetRef.current.secondary]
    let curDaylight = document.documentElement.classList.contains('light') ? 1 : 0
    let curBilateral = bilateralRef.current
    let curPortal = enteringRef.current ? 1 : 0
    const rippleData = new Float32Array(24)

    const start = performance.now()
    let prev = start
    let raf = 0
    // Continuous rolling frame-budget monitor so weak/warm phones drop down automatically
    let sampleFrames = 0
    let sampleMs = 0
    let slowStrikes = 0

    const frame = (now: number) => {
      if (document.hidden || gl.isContextLost()) {
        prev = now
        raf = requestAnimationFrame(frame)
        return
      }

      const rawMs = now - prev
      const dt = Math.min(0.1, Math.max(0.001, rawMs / 1000))
      prev = now

      // Ignore tab-switch spikes; sample real continuous frame pacing after 1.5s warmup
      if (now - start > 1500 && rawMs > 4 && rawMs < 180) {
        sampleFrames++
        sampleMs += rawMs
        if (sampleFrames >= 30) {
          const avgMs = sampleMs / sampleFrames
          sampleFrames = 0
          sampleMs = 0
          if (avgMs > 26) {
            if (resFactor > 0.7) {
              resFactor = 0.65
              resize()
            } else if (++slowStrikes >= 2) {
              degradeCbRef.current?.()
              return
            }
          } else {
            slowStrikes = 0
          }
        }
      }

      const t = (now - start) / 1000
      clockRef.current = t

      const mixK = 1 - Math.exp(-dt * 3.2)
      const target = targetRef.current
      for (let i = 0; i < 3; i++) {
        curPrimary[i] += (target.primary[i] - curPrimary[i]) * mixK
        curSecondary[i] += (target.secondary[i] - curSecondary[i]) * mixK
      }
      const wantLight = document.documentElement.classList.contains('light')
      if (wantLight) ensureDawn()
      else ensureDark()
      // Only crossfade once the target texture has finished decoding so there's zero dark flash
      const dstDaylight = wantLight && dawnLoaded ? 1 : !wantLight && darkLoaded ? 0 : curDaylight
      curDaylight += (dstDaylight - curDaylight) * (1 - Math.exp(-dt * 6.0))
      curBilateral += (bilateralRef.current - curBilateral) * mixK
      const dstPortal = enteringRef.current ? 1 : 0
      curPortal += (dstPortal - curPortal) * (1 - Math.exp(-dt * 6.5))

      const px = parseFloat(host?.style.getPropertyValue('--px') || '0') || 0
      const py = parseFloat(host?.style.getPropertyValue('--py') || '0') || 0

      rippleData.fill(0)
      for (let i = 0; i < 6; i++) {
        const rp = ripplesRef.current[i]
        if (!rp) continue
        rippleData[i * 4] = rp.x
        rippleData[i * 4 + 1] = rp.y
        rippleData[i * 4 + 2] = rp.t
        rippleData[i * 4 + 3] = rp.strength
      }

      gl.viewport(0, 0, width, height)
      gl.useProgram(program)
      gl.bindVertexArray(vao)

      const fallbackTex = darkHandle?.tex ?? dawnHandle?.tex ?? null
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, darkHandle?.tex ?? fallbackTex)
      gl.uniform1i(uHallDark, 0)

      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, dawnHandle?.tex ?? fallbackTex)
      gl.uniform1i(uHallDawn, 1)

      gl.uniform1f(uTime, t)
      gl.uniform2f(uRes, width, height)
      gl.uniform1f(uWidthScale, widthScale)
      gl.uniform2f(uParallax, px, py)
      gl.uniform1f(uDaylight, curDaylight)
      gl.uniform1f(uPortal, curPortal)
      gl.uniform1f(uBilateral, curBilateral)
      gl.uniform3f(uPrimary, curPrimary[0], curPrimary[1], curPrimary[2])
      gl.uniform3f(uSecondary, curSecondary[0], curSecondary[1], curSecondary[2])
      gl.uniform4fv(uRipples, rippleData)

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      if (!signalledReady) checkReady()
      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      darkHandle?.cancel()
      dawnHandle?.cancel()
      ro?.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      if (darkHandle?.tex) gl.deleteTexture(darkHandle.tex)
      if (dawnHandle?.tex) gl.deleteTexture(dawnHandle.tex)
      if (vao) gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
      readyCbRef.current?.(false)
    }
  }, [active])

  return <canvas ref={canvasRef} className="hall-webgl" aria-hidden="true" />
}
