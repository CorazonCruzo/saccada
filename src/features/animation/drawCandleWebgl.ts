/**
 * WebGL2 GPU renderer for the sacred Trataka Candle — photorealistic macro
 * volumetric flame & sculpted beeswax altar candle at 512x512 @ 60 fps.
 *
 * Features:
 * - Sculpted translucent beeswax pillar with 3D elliptical glistening molten wax bowl,
 *   natural wax drips, and deep honey-amber subsurface scattering,
 * - Curved braided cotton wick with pulsing crimson-orange coal tip visible right inside
 *   the translucent dark vapor heart,
 * - Slender, sensuous living teardrop flame with crystalline sapphire-cobalt oxygenated
 *   meniscus, rich molten saffron-vermilion mantle, incandescent pearl-gold core, and
 *   ACES filmic tonemapping (vivid amber fire, never milky/flat!),
 * - Subtle optical macro diffraction halo, warm rising golden motes, and graceful
 *   incense smoke wisp when the candle dims at eyes-closed phases.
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
uniform float uVisibility;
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = m * p * 2.04 + vec2(9.2, -5.7);
    a *= 0.5;
  }
  return v;
}

float draftWave(float t) {
  return 0.52 * sin(t * 1.17) + 0.27 * sin(t * 2.53 + 1.3) + 0.14 * sin(t * 4.41 + 2.8) + 0.07 * sin(t * 7.6 + 0.6);
}

// Vivid physical flame blackbody spectrum with rich saturated amber-vermilion edges
vec3 flameColor(float temp) {
  float t = clamp(temp, 0.0, 1.0);
  vec3 c0 = vec3(0.45, 0.04, 0.005); // deep crimson halo
  vec3 c1 = vec3(0.95, 0.22, 0.015); // vivid vermilion
  vec3 c2 = vec3(1.00, 0.48, 0.04);  // molten saffron-orange
  vec3 c3 = vec3(1.00, 0.78, 0.18);  // rich liquid gold
  vec3 c4 = vec3(1.00, 0.94, 0.68);  // warm butter-pearl
  vec3 c5 = vec3(1.00, 0.99, 0.94);  // incandescent core

  float s = t * 5.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s - 1.0);
  if (s < 3.0) return mix(c2, c3, s - 2.0);
  if (s < 4.0) return mix(c3, c4, s - 3.0);
  return mix(c4, c5, s - 4.0);
}

vec3 acesTone(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  float vis = clamp(uVisibility, 0.0, 1.0);
  float t = uTime;

  float breath = 0.5 + 0.5 * sin(t * 1.42 + 0.55 * sin(t * 0.61));
  float sway = draftWave(t * 0.85) * 0.068;
  float stretch = (0.34 + 0.66 * vis) * (0.94 + 0.10 * breath);

  // Sculpted proportions: slender tall flame centered in the astrolabe, glowing beeswax base below
  float waxCenterY = -0.355;
  float waxHalfW = 0.195;
  float rimRy = 0.042; // 3D perspective elliptical molten bowl top
  float wickBaseY = waxCenterY - 0.012;
  float wickTipY = waxCenterY + 0.135;
  float flameFootY = waxCenterY + 0.065;
  float flameHeight = 0.84 * stretch;

  // ── 1. Sculpted 3D Beeswax Pillar + Glistening Elliptical Molten Bowl ───
  vec3 waxCol = vec3(0.0);
  float waxAlpha = 0.0;

  float xNorm = p.x / waxHalfW;
  // Slightly scalloped melted top lip (lower on one side where wax flowed)
  float lipUndulate = 0.012 * sin(xNorm * 3.14159 + 0.6) - 0.008 * cos(xNorm * 6.283);
  float frontRimY = waxCenterY - rimRy * sqrt(max(0.0, 1.0 - min(1.0, xNorm * xNorm))) + lipUndulate;
  float backRimY = waxCenterY + rimRy * sqrt(max(0.0, 1.0 - min(1.0, xNorm * xNorm))) + lipUndulate * 0.5;

  // 3D elliptical top bowl interior (molten liquid wax pool reflecting flame!)
  vec2 bowlUv = vec2(xNorm, (p.y - (waxCenterY + lipUndulate * 0.7)) / rimRy);
  float bowlR = length(bowlUv);
  float inBowl = smoothstep(1.04, 0.90, bowlR);

  // Cylindrical pillar wall below frontRimY
  float cylWall = smoothstep(1.03, 0.94, abs(xNorm))
    * smoothstep(frontRimY + 0.014, frontRimY - 0.008, p.y)
    * smoothstep(-0.92, -0.52, p.y)
    * smoothstep(0.95, 0.72, r);

  float lightPow = (0.35 + 0.65 * vis) * (0.90 + 0.14 * breath);
  vec2 lightSrc = vec2(sway * 0.28, flameFootY + 0.14);

  if (inBowl > 0.001 || cylWall > 0.001) {
    float cylZ = sqrt(max(0.0, 1.0 - clamp(xNorm * xNorm, 0.0, 1.0)));
    float grain = (fbm(vec2(p.x * 18.0, p.y * 12.0)) - 0.5) * 0.08;

    // Deep physical subsurface scattering (honey-amber glow radiating through translucent beeswax!)
    float dLight = length((p - lightSrc) * vec2(1.05, 0.85));
    float sssDeep = exp(-dLight * 3.15) * lightPow;
    float sssCore = exp(-dLight * 6.2) * lightPow;

    // Pillar wall shading
    vec3 shadowWax = uDaylight > 0.5 ? vec3(0.58, 0.44, 0.28) : vec3(0.08, 0.038, 0.02);
    vec3 litWax = uDaylight > 0.5 ? vec3(0.93, 0.84, 0.68) : vec3(0.32, 0.17, 0.07);
    vec3 wall = mix(shadowWax, litWax, cylZ * 0.78 + grain);
    // Rich translucent amber SSS inside upper 35% of the pillar
    wall += vec3(1.00, 0.48, 0.07) * sssDeep * (1.35 - 0.45 * uDaylight);
    wall += vec3(1.00, 0.80, 0.30) * sssCore * 0.95;

    // Bright translucent front rim edge catching flame grazing light
    float rimThin = exp(-pow((p.y - frontRimY) / 0.014, 2.0)) * smoothstep(0.98, 0.15, abs(xNorm));
    wall += vec3(1.00, 0.86, 0.46) * rimThin * 1.15 * lightPow;

    // Organic sculpted wax tear droplets sliding down the sides
    float drip1 = exp(-pow((xNorm - 0.56) * 8.5, 2.0)) * smoothstep(frontRimY - 0.24, frontRimY - 0.03, p.y) * smoothstep(frontRimY + 0.005, frontRimY - 0.02, p.y);
    float drip2 = exp(-pow((xNorm + 0.68) * 9.5, 2.0)) * smoothstep(frontRimY - 0.15, frontRimY - 0.02, p.y) * smoothstep(frontRimY + 0.005, frontRimY - 0.015, p.y);
    wall += vec3(1.00, 0.72, 0.32) * (drip1 + drip2 * 0.8) * 0.42 * sssDeep;

    // Glistening recessed molten wax pool on top elliptical face!
    float poolDepth = smoothstep(1.0, 0.25, bowlR);
    float liquidRipple = 0.5 + 0.5 * sin(bowlR * 18.0 - t * 2.2 + grain * 10.0);
    vec3 moltenPool = mix(
      vec3(0.76, 0.36, 0.08),
      vec3(1.00, 0.84, 0.44),
      clamp(0.45 + 0.45 * poolDepth * lightPow + 0.18 * liquidRipple, 0.0, 1.0)
    );
    // Glossy specular flame reflection on the melted pool surface
    float poolSpec = exp(-pow((bowlUv.x - sway * 0.8) * 2.8, 2.0)) * exp(-pow((bowlUv.y + 0.1) * 2.4, 2.0));
    moltenPool += vec3(1.00, 0.95, 0.74) * poolSpec * 0.85 * lightPow;
    // Translucent outer lip of the top face
    float backRimEdge = exp(-pow((p.y - backRimY) / 0.012, 2.0)) * smoothstep(0.98, 0.1, abs(xNorm));
    moltenPool += vec3(1.00, 0.78, 0.36) * backRimEdge * 0.65 * lightPow;

    // Combine wall (in front) and bowl (top recess)
    waxCol = mix(moltenPool, wall, smoothstep(frontRimY + 0.006, frontRimY - 0.006, p.y));
    waxAlpha = clamp(max(cylWall, inBowl * smoothstep(-0.92, -0.52, p.y)), 0.0, 1.0);
  }

  // ── 2. Curved Braided Wick + Glowing Incandescent Ember Tip ─────────────
  vec3 wickCol = vec3(0.0);
  float wickAlpha = 0.0;
  if (p.y >= wickBaseY - 0.02 && p.y <= wickTipY + 0.03) {
    float wy = clamp((p.y - wickBaseY) / max(0.001, wickTipY - wickBaseY), 0.0, 1.0);
    float wickX = 0.018 * wy * wy + sway * 0.035 * wy;
    float dWick = abs(p.x - wickX);
    float wickHalf = mix(0.012, 0.0085, wy);
    float wMask = smoothstep(wickHalf + 0.006, wickHalf - 0.0025, dWick)
      * smoothstep(wickBaseY - 0.008, wickBaseY + 0.010, p.y)
      * smoothstep(wickTipY + 0.010, wickTipY - 0.006, p.y);

    // Rich dark braided carbon wick -> pulsing crimson-orange coal bead at tip!
    float coal = smoothstep(0.58, 1.0, wy) * (0.35 + 0.65 * vis);
    float emberPulse = 0.86 + 0.14 * sin(t * 4.5);
    vec3 emberRgb = mix(vec3(0.95, 0.16, 0.01), vec3(1.0, 0.68, 0.14), smoothstep(0.78, 1.0, wy)) * emberPulse * 1.9;
    wickCol = mix(vec3(0.04, 0.028, 0.024), emberRgb, coal);
    wickAlpha = wMask;

    float coalDist = length(p - vec2(0.018, wickTipY - 0.003));
    float coalGlow = exp(-coalDist * 30.0) * (0.28 + 0.72 * vis) * emberPulse;
    wickCol += vec3(1.0, 0.34, 0.04) * coalGlow * 1.4;
    wickAlpha = max(wickAlpha, coalGlow * 0.55);
  }

  // ── 3. Slender Living Volumetric Flame (Sapphire Base + Dark Vapor Heart + Molten Gold) ──
  vec3 flameRgb = vec3(0.0);
  float flameCoverage = 0.0;
  float blueMeniscus = 0.0;

  if (vis > 0.001) {
    float h = (p.y - flameFootY) / max(0.05, flameHeight);

    if (h > -0.06 && h < 1.18) {
      float hc = clamp(h, 0.0, 1.0);
      // Graceful S-curve buoyancy sway propagating smoothly from base to tip
      float lagT = t - hc * 0.38;
      float sCurve = draftWave(lagT * 0.90) * 0.085 * pow(hc, 1.75)
        + 0.028 * sin(lagT * 2.9 + hc * 3.8) * smoothstep(0.16, 0.95, hc);

      // Subtle rising convective turbulence
      vec2 flowUv = vec2((p.x - sCurve) * 4.8, hc * 2.8 - t * 1.65);
      float turb1 = fbm(flowUv) - 0.5;
      float turb2 = noise2(flowUv * 2.4 + vec2(turb1 * 1.2, -t * 1.25)) - 0.5;
      float eddy = turb1 * 0.7 + turb2 * 0.3;

      // Classic slender sacred candle flame profile (graceful tapered spear, NOT chunky cone!)
      float roundFoot = sqrt(max(0.0, 1.0 - exp(-max(0.0, h + 0.015) * 14.0)));
      float taper = pow(max(0.0, 1.0 - clamp(h, 0.0, 1.0)), 0.88);
      float bulge = 1.0 + 0.16 * sin(pow(hc, 0.72) * 3.14159) + 0.06 * sin(t * 2.3 - hc * 4.2);
      float halfW = 0.142 * roundFoot * taper * bulge * (0.72 + 0.28 * vis);

      float dx = (p.x - sCurve) + eddy * (0.010 + 0.042 * smoothstep(0.18, 0.96, hc));
      float normX = dx / max(0.006, halfW);
      float r2 = normX * normX;

      float edgeSoft = 0.18 + 0.32 * hc * hc;
      float shell = smoothstep(1.0 + edgeSoft, 1.0 - edgeSoft * 0.65, abs(normX))
        * smoothstep(-0.03, 0.06, h)
        * smoothstep(1.04, 0.82, h);

      // (a) Transparent dark unburned vapor cone right around the upper wick!
      float vaporCone = exp(-r2 * 2.15) * smoothstep(-0.02, 0.07, h) * (1.0 - smoothstep(0.16, 0.42, h + eddy * 0.08));
      float vapor = clamp(vaporCone * shell, 0.0, 1.0);

      // (b) Crystalline sapphire-cobalt oxygenated base cupping the lower meniscus!
      float blueBand = exp(-pow((h - 0.08) / 0.095, 2.0)) * smoothstep(-0.02, 0.035, h);
      float blueEdge = smoothstep(0.28, 0.96, abs(normX)) * smoothstep(1.22, 0.78, abs(normX));
      blueMeniscus = blueBand * (1.15 * blueEdge + 0.30 * shell) * vis;
      vec3 cobaltCol = mix(vec3(0.05, 0.28, 1.00), vec3(0.30, 0.82, 1.00), smoothstep(0.02, 0.15, h));

      // (c) Luminous incandescent mantle with vivid orange-gold rim & pearl-white heart!
      float mantleRise = smoothstep(0.12, 0.38, h + eddy * 0.07);
      float radialCore = sqrt(max(0.0, 1.0 - clamp(r2 * 0.96, 0.0, 1.0)));
      // Keep outer boundary hot amber-orange, peak incandescent white strictly inside the upper heart!
      float tempField = (0.36 + 0.56 * radialCore) * (0.72 + 0.32 * exp(-pow((h - 0.48) / 0.26, 2.0)))
        * (1.0 + 0.20 * eddy) * (1.0 - 0.85 * vapor);
      float density = shell * mantleRise * (1.0 - 0.88 * vapor);

      // Fiery translucent orange outer rim hugging the flame body
      float rimFire = exp(-pow((abs(normX) - 0.94) / 0.34, 2.0)) * smoothstep(0.10, 0.30, h) * smoothstep(1.06, 0.65, h);

      vec3 fireBody = flameColor(clamp(tempField * (0.94 + 0.10 * breath), 0.0, 1.0));
      // Drive brightness strongly in the heart while preserving deep saffron-vermilion rim!
      float intensity = density * (0.95 + 1.45 * pow(radialCore, 1.6)) * (0.45 + 0.55 * vis);

      flameRgb = fireBody * intensity
        + cobaltCol * blueMeniscus * 1.65
        + vec3(1.00, 0.36, 0.03) * rimFire * 0.55 * vis;

      // Dark vapor cavity keeps the flame convincingly translucent right over the glowing wick!
      flameCoverage = clamp(density * 0.94 + blueMeniscus * 0.78 + rimFire * 0.35, 0.0, 1.0) * vis;
    }
  }

  // ── 4. Cinematic Temple Halation, Golden Diffraction Corona & Updraft Motes ──
  vec2 lightCenter = vec2(sway * 0.35, flameFootY + flameHeight * 0.42);
  vec2 dL = p - lightCenter;
  float distL = length(dL);
  float glowPow = (0.92 + 0.12 * breath) * pow(vis, 0.72);

  // Rich warm multi-layer optical bloom
  float innerGlow = exp(-distL * distL * 9.5);
  float midGlow = exp(-distL * distL * 2.8) * smoothstep(1.0, 0.28, r);
  // Subtle optical diffraction aura + delicate horizontal macro glint across flame heart
  float diffRing = exp(-pow((distL - 0.44) / 0.11, 2.0)) * smoothstep(0.98, 0.52, r);
  float anamorphic = exp(-abs(dL.y) * 28.0) * exp(-abs(dL.x) * 4.5) * 0.24;

  vec3 halation = (
    vec3(1.00, 0.68, 0.20) * innerGlow * 0.65 +
    vec3(0.96, 0.38, 0.05) * midGlow * 0.42 +
    mix(vec3(1.00, 0.56, 0.12), vec3(0.28, 0.84, 0.82), 0.16) * diffRing * 0.16 +
    vec3(1.00, 0.84, 0.46) * anamorphic
  ) * glowPow * (1.0 - 0.42 * uDaylight);

  // Delicate rising glowing golden dust sparks in the warm thermal draft
  vec3 motes = vec3(0.0);
  if (vis > 0.15) {
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float life = fract(fi * 0.371 + t * (0.13 + mod(fi, 4.0) * 0.030));
      float mx = sway * life * 0.9 + sin(t * 0.95 + fi * 2.7 + life * 4.5) * (0.08 + 0.16 * life) + (hash21(vec2(fi, 3.1)) - 0.5) * 0.15;
      float my = flameFootY + 0.12 + life * 0.86;
      float md = length(p - vec2(mx, my));
      float spark = exp(-md * md * 2600.0) * sin(life * 3.14159) * (1.0 - life * 0.30);
      motes += vec3(1.00, 0.78, 0.34) * spark * 1.15 * vis;
    }
  }

  // Graceful incense smoke curl when the candle dims at eyes-closed phases
  vec3 wisp = vec3(0.0);
  float wispAlpha = 0.0;
  if (vis < 0.75 && p.y > wickTipY) {
    float fadeFactor = smoothstep(0.75, 0.15, vis) * smoothstep(0.0, 0.15, vis + 0.05);
    float sy = (p.y - wickTipY) / 0.75;
    float sx = p.x - 0.018 - 0.075 * sin(sy * 5.2 - t * 1.6) * sy;
    float smoke = exp(-pow(sx / (0.022 + 0.072 * sy), 2.0)) * exp(-sy * 2.3) * smoothstep(0.0, 0.08, sy);
    wisp = vec3(0.72, 0.80, 0.84) * smoke * 0.38 * fadeFactor;
    wispAlpha = smoke * 0.34 * fadeFactor;
  }

  // ── 5. Physically Grounded Composite + ACES Filmic Tonemapping ─────────
  vec3 col = halation;
  float alpha = clamp(length(halation) * 0.68, 0.0, 1.0);

  // Wax pillar behind wick & flame
  col = mix(col, waxCol + halation * 0.20, waxAlpha);
  alpha = max(alpha, waxAlpha);

  // Curved wick & incandescent ember stays visibly nestled inside the dark vapor core!
  col = mix(col, wickCol, wickAlpha);
  alpha = max(alpha, wickAlpha);

  // Additive luminous fire over dark vapor/wick + gentle coverage
  col = mix(col, flameRgb, flameCoverage * 0.74) + flameRgb * 0.42 + motes + wisp;
  alpha = clamp(max(alpha, max(flameCoverage, wispAlpha)) + length(motes) * 0.45, 0.0, 1.0);

  // ACES filmic tonemapping keeps molten saffron-orange saturated while bright heart glows white-gold
  col = acesTone(col * 1.08);
  alpha *= smoothstep(1.0, 0.84, r);

  fragColor = vec4(col, alpha);
}
`

interface CandleGl {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  vao: WebGLVertexArrayObject | null
  uTime: WebGLUniformLocation | null
  uVisibility: WebGLUniformLocation | null
  uDaylight: WebGLUniformLocation | null
}

let cached: CandleGl | null | undefined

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

function getCandleGl(): CandleGl | null {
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
    uVisibility: gl.getUniformLocation(program, 'uVisibility'),
    uDaylight: gl.getUniformLocation(program, 'uDaylight'),
  }
  return cached
}

export function hasWebglCandle(): boolean {
  return getCandleGl() !== null
}

export function renderCandleWebgl(
  size: number,
  time: number,
  visibility: number,
  daylight: boolean,
): HTMLCanvasElement | null {
  const ctx = getCandleGl()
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
  gl.uniform1f(ctx.uVisibility, visibility)
  gl.uniform1f(ctx.uDaylight, daylight ? 1 : 0)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  return ctx.canvas
}
