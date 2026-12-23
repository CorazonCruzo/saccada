import { getFireProgram, prepareFireViewport } from './fireWebglContext'

/**
 * WebGL2 GPU renderer for Aurora ("spire") — a transcendent, unified 3D
 * celestial auroral entity (volumetric polar magnetosphere & living corona of
 * light). A single sculptural 3D dipole aura-shell and nested emerald-cyan-
 * amethyst-orchid meridian light curtains revolve serenely around a luminous
 * opal-emerald astral heart inside a velvet starry cosmos (zero amorphous
 * sprawl, zero wriggling ribbons).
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

// Smooth chromatic-preserving filmic tone curve keeping jewel-rich emerald/amethyst/rose
vec3 jewelTone(vec3 x) {
  float peak = max(x.r, max(x.g, x.b));
  if (peak < 0.0001) return vec3(0.0);
  float mapped = (peak * (2.35 * peak + 0.04)) / (peak * (2.25 * peak + 0.62) + 0.14);
  vec3 chrom = x * (mapped / peak);
  float hot = smoothstep(0.90, 1.75, peak);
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

// Ray-sphere intersection against origin-centered bounding sphere of radius R
vec2 intersectSphere(vec3 ro, vec3 rd, float R) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - R * R;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

/**
 * Evaluate the unified 3D Auroral Entity (Celestial Polar Magnetosphere) at local 3D point q:
 * - Sculpted, crystal-clear 3D magnetic dipole corona (thin luminous meridian curtains
 *   converging into radiant North & South polar auroral crowns, with velvet cosmos visible between rays)
 * - Emerald & glacial-cyan luminous heart-mantle rising into sapphire, royal amethyst & orchid-rose crests
 * - Gossamer 3D equatorial halo ring uniting the entity's silhouette in three-dimensional space
 * - Luminous breathing astral heart & delicate polar spire axis tying core and crowns into one being
 */
vec3 sampleEntity(vec3 q, float t, float breath) {
  float rad = length(q);
  float invRad = 1.0 / max(rad, 1e-4);
  float cosT = clamp(q.y * invRad, -1.0, 1.0);
  float absCosT = abs(cosT);
  float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
  float phi = atan(q.z, q.x);

  // Sculpted dipole magnetosphere profile: full noble spherical vault curving gracefully into glowing polar crowns
  float dipoleCurve = 0.35 + 0.65 * pow(sinT, 1.20);
  float harmonic = 1.0
    + 0.020 * sin(phi * 3.0 + cosT * 2.2 - t * 0.36)
    + 0.011 * cos(phi * 5.0 - cosT * 2.8 + t * 0.28);
  float scale = breath * harmonic;

  // Razor-crisp, translucent 3D dipole auroral shells (thin enough to read as crystalline 3D light!)
  float rInner = 0.445 * dipoleCurve * scale;
  float rOuter = 0.625 * (0.40 + 0.60 * pow(sinT, 1.12)) * scale;

  float dInner = abs(rad - rInner);
  float dOuter = abs(rad - rOuter);

  float shellInner = exp(-(dInner * dInner) / (0.032 * 0.032));
  float shellOuter = exp(-(dOuter * dOuter) / (0.034 * 0.034));

  // Crisp, high-contrast vertical/meridional organ-pipe aurora shafts streaming from pole to pole
  // Zero wriggling tubes: smooth longitudinal field lines gently rotating with the unified entity
  float twist = phi + cosT * 0.52;
  float drift = t * 0.22;
  float env = smoothstep(0.16, 0.86, noise2(vec2(sin(phi) * 2.2 + cos(phi) * 1.9 - drift * 0.4, cosT * 2.4 + 3.1)));

  float r1 = pow(0.5 + 0.5 * sin(twist * 10.0 - t * 0.42 + env * 2.4), 2.5);
  float r2 = pow(0.5 + 0.5 * sin(phi * 17.0 - cosT * 1.4 + t * 0.30), 3.1);
  float r3 = pow(0.5 + 0.5 * sin(twist * 27.0 + t * 0.22), 3.6);
  float sharpShafts = 0.14 + 0.86 * clamp(r1 * 0.64 + r2 * 0.46 + r3 * 0.30, 0.0, 1.35);

  // Subtle upward-streaming shimmer along the magnetic field lines toward the crown
  float fieldPulse = 0.80 + 0.20 * sin(absCosT * 11.0 - t * 0.95 + phi * 2.0);

  // Slow luminous harp-wave sweeping serenely around the entity's crown
  float tide = 0.48 + 0.52 * sin(phi * 2.0 - t * 0.36 + cosT * 1.4);

  // Physical aurora polar oval enhancement (brightest where magnetic field lines converge at poles!)
  float polarCrown = exp(-pow((absCosT - 0.72) / 0.25, 2.0));
  float polarCapGlow = smoothstep(0.58, 0.98, absCosT);

  // True Aurora jewel palette: ELECTRIC EMERALD & GLACIAL CYAN lead, ROYAL AMETHYST & ORCHID crown the outer veil
  vec3 colEmerald  = vec3(0.04, 1.00, 0.70);
  vec3 colCyan     = vec3(0.06, 0.94, 1.00);
  vec3 colSapphire = vec3(0.16, 0.46, 1.00);
  vec3 colAmethyst = vec3(0.60, 0.24, 1.00);
  vec3 colOrchid   = vec3(1.00, 0.34, 0.86);
  vec3 colOpal     = vec3(0.90, 1.00, 0.97);

  // Inner dipole mantle: luminous glacier-emerald & electric cyan polar curtains gleaming against cosmic depth
  float innerAlt = smoothstep(0.92, 0.12, absCosT);
  vec3 innerHue = innerAlt < 0.56
    ? mix(colEmerald, colCyan, smoothstep(0.0, 0.56, innerAlt))
    : mix(colCyan, colSapphire, smoothstep(0.56, 1.0, innerAlt));
  innerHue = mix(innerHue, colOpal, clamp((polarCrown * 0.8 + polarCapGlow * 0.5) * sharpShafts * 0.42, 0.0, 0.50));

  // Outer celestial corona shell: luminous cyan-emerald base rising into royal amethyst & orchid-rose crests
  float outerBlend = clamp(0.18 + 0.82 * sinT * (0.52 + 0.48 * sin(phi * 2.0 - t * 0.24)), 0.0, 1.0);
  vec3 outerHue = outerBlend < 0.44
    ? mix(colEmerald, colCyan, smoothstep(0.0, 0.44, outerBlend))
    : outerBlend < 0.76
      ? mix(colCyan, colAmethyst, smoothstep(0.44, 0.76, outerBlend))
      : mix(colAmethyst, colOrchid, smoothstep(0.76, 1.0, outerBlend));
  outerHue = mix(outerHue, colEmerald, polarCrown * 0.62);

  // Radiant inner polar curtain energy (vibrant emerald-cyan star of the show!)
  float innerEnergy = shellInner
    * (0.36 + 1.55 * polarCrown + 0.65 * polarCapGlow)
    * sharpShafts * fieldPulse * tide * 2.75;

  // Sculpted outer 3D luminous veil (crisp emerald/cyan/amethyst/orchid silhouette!)
  float outerEnergy = shellOuter
    * (0.28 + 0.66 * sinT + 0.82 * polarCrown)
    * (0.28 + 0.95 * sharpShafts) * (0.58 + 0.42 * tide) * 1.82;

  // Gossamer 3D equatorial prism ring orbiting cleanly around the entity's waist
  // Gives unmistakable sculpted 3D unity & echoes the golden astrolabe geometry!
  float eqRad = length(q.xz);
  float dEqR = abs(eqRad - 0.600 * breath);
  float dEqY = abs(q.y);
  float eqRing = exp(-(dEqR * dEqR) / (0.044 * 0.044))
               * exp(-(dEqY * dEqY) / (0.022 * 0.022))
               * (0.58 + 0.42 * sin(phi * 3.0 - t * 0.45));
  vec3 eqCol = mix(
    mix(colCyan, vec3(0.94, 0.98, 0.84), 0.45 + 0.45 * cos(phi * 2.0 + t * 0.32)),
    colOrchid,
    0.32 * (0.5 + 0.5 * sin(phi * 2.0 - t * 0.28))
  );

  // Luminous polar crown halos filling both magnetic poles with serene emerald-opal radiance (no dark pit!)
  float cuspR = abs(eqRad - 0.165 * breath);
  float cuspY = abs(abs(q.y) - 0.345 * breath);
  float polarHalo = exp(-(cuspR * cuspR) / (0.068 * 0.068))
                  * exp(-(cuspY * cuspY) / (0.058 * 0.058))
                  * (0.48 + 0.52 * sharpShafts);

  // Delicate luminous polar spire axis linking the astral heart cleanly through both polar crowns
  float polarAxis = exp(-(eqRad * eqRad) / (0.064 * 0.064))
                  * smoothstep(0.52, 0.08, abs(q.y))
                  * (0.66 + 0.34 * sin(abs(q.y) * 16.0 - t * 1.05));
  vec3 axisCol = mix(colOpal, colEmerald, smoothstep(0.06, 0.38, abs(q.y)));

  // Crystalline opal-emerald astral heart (focused luminous pearl + delicate concentric iris halo)
  float heartCore = exp(-(rad * rad) / (0.056 * 0.056));
  float heartGlow = exp(-(rad * rad) / (0.145 * 0.145));
  float irisRing  = exp(-pow((rad - 0.175 * breath) / 0.028, 2.0)) * (0.60 + 0.40 * sin(phi * 4.0 + t * 0.4));
  vec3 heartCol = colOpal * heartCore * 2.25
                + mix(colEmerald, colCyan, 0.45 + 0.30 * sin(t * 0.5)) * heartGlow * 1.12
                + mix(colCyan, colOrchid, 0.34) * irisRing * 0.88;

  return innerHue * innerEnergy
       + outerHue * outerEnergy
       + eqCol * eqRing * 1.72
       + mix(colEmerald, colOpal, 0.42) * polarHalo * 1.48
       + axisCol * polarAxis * 1.05
       + heartCol;
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  // Serene, hypnotic, celestial pace
  float t = uTime * 0.48;
  float breathWave = 0.5 + 0.5 * sin(uTime * 0.44);
  float breathScale = 0.978 + 0.044 * breathWave;

  // Feathered portal mask — dissolves cleanly inside the bronze astrolabe lens
  float edgeMist = (fbm(rot2(t * 0.035) * p * 2.8) - 0.5) * 0.09;
  float portalMask = smoothstep(0.91, 0.42, r + edgeMist * 0.34);
  float voidDisc = smoothstep(0.76, 0.30, r + edgeMist * 0.24);

  // ── 1. Velvet Deep Polar Cosmos + Delicate Milky Way + JWST Stars ─────
  vec3 zenithCol  = vec3(0.002, 0.005, 0.020);
  vec3 horizonCol = vec3(0.006, 0.020, 0.052);
  vec3 sky = mix(horizonCol, zenithCol, clamp(p.y * 0.5 + 0.5, 0.0, 1.0));

  vec2 mw = rot2(-0.56) * p;
  float mwBand = exp(-mw.y * mw.y * 6.4);
  float mwDust = fbm(mw * 3.6 + vec2(t * 0.015, -t * 0.010));
  vec3 mwCol = mix(vec3(0.06, 0.40, 0.74), vec3(0.56, 0.16, 0.82), fbm(mw * 5.8));
  sky += mwCol * mwBand * mwDust * 0.34;

  vec3 stars = starfield(p, uTime * 0.70) * smoothstep(0.92, 0.12, r);

  // ── 2. High-Clarity 44-Step Volumetric 3D Auroral Entity Raymarch ─────
  // Slightly elevated 3/4 cosmic viewpoint: reveals the emerald north polar crown + 3D equatorial halo!
  vec3 ro = vec3(0.0, 0.0, 2.20);
  vec3 rd = normalize(vec3(p, -1.78));

  float boundR = 0.82;
  vec2 hit = intersectSphere(ro, rd, boundR);

  vec3 entityCol = vec3(0.0);
  float entityDensity = 0.0;

  if (hit.y > 0.0) {
    float tStart = max(0.0, hit.x);
    float tEnd = hit.y;
    const int STEPS = 44;
    float ds = (tEnd - tStart) / float(STEPS);

    // Noble tilted 3D axis (-16 deg Z, +27 deg X with gentle cosmic precession) + serene rotation
    float spin = t * 0.26;
    float tiltX = 0.47 + 0.070 * sin(t * 0.25);
    float tiltZ = -0.28 + 0.040 * cos(t * 0.20);

    mat2 rZ = rot2(tiltZ);
    mat2 rX = rot2(tiltX);
    mat2 rY = rot2(spin);

    for (int i = 0; i < STEPS; i++) {
      float dist = tStart + (float(i) + 0.5) * ds;
      vec3 pos = ro + rd * dist;

      vec3 q = pos;
      q.xy = rZ * q.xy;
      q.yz = rX * q.yz;
      q.xz = rY * q.xz;

      float rBoundFade = smoothstep(boundR, 0.68, length(pos));
      vec3 emit = sampleEntity(q, t, breathScale) * rBoundFade;

      // Subtle 3D depth separation: front hemisphere gleams emerald-crisp, far hemisphere deepens into sapphire/amethyst
      float depthBack = smoothstep(0.55, -0.55, pos.z);
      emit *= mix(vec3(1.08, 1.08, 1.02), vec3(0.76, 0.66, 1.12), depthBack * 0.48);

      entityCol += emit * ds * 1.82;
      entityDensity += max(emit.r, max(emit.g, emit.b)) * ds * 1.24;
    }
  }

  // ── 3. Radiant Polar Corona Rays & Pin-Sharp Astral Core Star ─────────
  // Delicate radial aurora rays gently breathing outward from the unified entity into the starry void
  float ang = atan(p.y, p.x);
  float coronaRays = pow(0.5 + 0.5 * sin(ang * 14.0 - t * 0.24 + noise2(vec2(cos(ang) * 2.1, sin(ang) * 2.1 + t * 0.08)) * 2.3), 2.2);
  float outerCrown = exp(-pow((r - 0.56) / 0.15, 2.0)) * smoothstep(0.86, 0.42, r) * (0.20 + 0.44 * coronaRays);
  vec3 crownCol = mix(
    vec3(0.04, 1.00, 0.74),
    vec3(0.74, 0.28, 1.00),
    0.5 + 0.5 * sin(ang * 2.0 + t * 0.22)
  );

  // Pin-sharp crystalline 4-point star resting inside the entity's opal heart
  float pulse = 0.86 + 0.14 * breathWave;
  float starPin = exp(-r * r * 420.0) * pulse;
  vec2 sr = rot2(0.7854 + sin(t * 0.14) * 0.07) * p;
  float starCross = (exp(-abs(sr.y) * 130.0) * exp(-abs(sr.x) * 11.5)
                   + exp(-abs(sr.x) * 130.0) * exp(-abs(sr.y) * 11.5)) * smoothstep(0.24, 0.0, r) * 0.62 * pulse;

  vec3 raw = sky * voidDisc
    + stars * 1.58
    + crownCol * outerCrown
    + entityCol
    + vec3(0.97, 1.00, 0.99) * (starPin * 0.92 + starCross);

  vec3 col = jewelTone(raw);

  // Preserve deep jewel polar night contrast on sunlit Dawn theme
  if (uDaylight > 0.5) {
    vec3 jewel = mix(vec3(0.006, 0.014, 0.056), col, 0.96);
    col = mix(col, jewel, smoothstep(0.82, 0.34, r) * 0.70);
  }

  float entityLuma = clamp(entityDensity * 0.95 + outerCrown * 0.95, 0.0, 1.0);
  float alpha = clamp(
    voidDisc * (0.94 + 0.04 * uDaylight)
      + entityLuma
      + length(stars) * 0.45,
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
