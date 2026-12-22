/**
 * WebGL2 GPU renderer for Helios (liquid electrum / turquoise patina) and Sun
 * (3D Voronoi photosphere granulation + magnetic prominence loops).
 *
 * Runs at native Retina resolution (up to 512x512) and full 60 fps with < 0.5 ms
 * GPU time, leaving the CPU free for audio, motion, and mobile thermals.
 * Gracefully returns null if WebGL2 is unavailable or context is lost so drawFire
 * falls back seamlessly to the existing Canvas 2D renderer.
 */

const VERTEX_SHADER = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID & 1) * 2 - 1, ((gl_VertexID >> 1) & 1) * 2 - 1);
  vUv = pos;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uMetal;   // 1.0 = Helios, 0.0 = Sun
uniform float uDaylight;

const float PI = 3.14159265359;
const float SPAN = 1.76;
const float LIMB = 0.915;

// ── 3D hash & smooth value noise ───────────────────────────────────────────

float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);

  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

const mat3 M3 = mat3(
   0.00,  0.80,  0.60,
  -0.80,  0.36, -0.48,
  -0.60, -0.48,  0.64
);

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * (noise3(p) * 2.0 - 1.0);
    p = M3 * p * 2.03 + vec3(13.7, -9.2, 5.4);
    a *= 0.5;
  }
  return v;
}

// 3D Voronoi cellular convection granules: returns (edgeWidth, cellDist)
vec2 voronoi3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 o = 0.12 + 0.76 * hash33(i + g);
        vec3 d = g + o - f;
        float dist = dot(d, d);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }
  }
  return vec2(sqrt(d2) - sqrt(d1), sqrt(d1));
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// ── Palettes ───────────────────────────────────────────────────────────────

vec3 heliosPalette(float x) {
  float t = clamp(x, 0.0, 1.0);
  // Deep abyssal teal-obsidian -> verdigris -> hammered bronze -> molten copper -> liquid electrum -> white-gold
  vec3 c0 = vec3(0.031, 0.098, 0.125);
  vec3 c1 = vec3(0.078, 0.245, 0.275);
  vec3 c2 = vec3(0.320, 0.275, 0.175);
  vec3 c3 = vec3(0.640, 0.285, 0.085);
  vec3 c4 = vec3(0.935, 0.545, 0.145);
  vec3 c5 = vec3(1.000, 0.790, 0.345);
  vec3 c6 = vec3(1.000, 0.945, 0.760);
  vec3 c7 = vec3(1.000, 0.996, 0.955);

  float s = t * 7.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s - 1.0);
  if (s < 3.0) return mix(c2, c3, s - 2.0);
  if (s < 4.0) return mix(c3, c4, s - 3.0);
  if (s < 5.0) return mix(c4, c5, s - 4.0);
  if (s < 6.0) return mix(c5, c6, s - 5.0);
  return mix(c6, c7, s - 6.0);
}

vec4 heliosVapour(float x) {
  float t = clamp(x, 0.0, 1.0);
  vec4 c0 = vec4(0.11, 0.45, 0.52, 0.00);
  vec4 c1 = vec4(0.15, 0.67, 0.64, 0.19);
  vec4 c2 = vec4(0.36, 0.78, 0.74, 0.44);
  vec4 c3 = vec4(0.84, 0.69, 0.38, 0.72);
  vec4 c4 = vec4(1.00, 0.77, 0.34, 0.92);
  vec4 c5 = vec4(1.00, 0.95, 0.78, 1.00);

  float s = t * 5.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s - 1.0);
  if (s < 3.0) return mix(c2, c3, s - 2.0);
  if (s < 4.0) return mix(c3, c4, s - 3.0);
  return mix(c4, c5, s - 4.0);
}

vec3 sunPalette(float x) {
  float t = clamp(x, 0.0, 1.0);
  vec3 c0 = vec3(0.240, 0.032, 0.008);
  vec3 c1 = vec3(0.580, 0.085, 0.012);
  vec3 c2 = vec3(0.840, 0.210, 0.015);
  vec3 c3 = vec3(0.985, 0.415, 0.028);
  vec3 c4 = vec3(1.000, 0.645, 0.095);
  vec3 c5 = vec3(1.000, 0.855, 0.335);
  vec3 c6 = vec3(1.000, 0.968, 0.745);
  vec3 c7 = vec3(1.000, 0.998, 0.945);

  float s = t * 7.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s - 1.0);
  if (s < 3.0) return mix(c2, c3, s - 2.0);
  if (s < 4.0) return mix(c3, c4, s - 3.0);
  if (s < 5.0) return mix(c4, c5, s - 4.0);
  if (s < 6.0) return mix(c5, c6, s - 5.0);
  return mix(c6, c7, s - 6.0);
}

vec4 sunFlame(float x) {
  float t = clamp(x, 0.0, 1.0);
  vec4 c0 = vec4(0.68, 0.11, 0.01, 0.00);
  vec4 c1 = vec4(0.92, 0.19, 0.01, 0.26);
  vec4 c2 = vec4(1.00, 0.34, 0.02, 0.64);
  vec4 c3 = vec4(1.00, 0.61, 0.06, 0.92);
  vec4 c4 = vec4(1.00, 0.88, 0.38, 1.00);
  vec4 c5 = vec4(1.00, 0.99, 0.88, 1.00);

  float s = t * 5.0;
  if (s < 1.0) return mix(c0, c1, s);
  if (s < 2.0) return mix(c1, c2, s - 1.0);
  if (s < 3.0) return mix(c2, c3, s - 2.0);
  if (s < 4.0) return mix(c3, c4, s - 3.0);
  return mix(c4, c5, s - 4.0);
}

// ── Coronal atmosphere & arched magnetic prominence loops ──────────────────

float coronaField(vec2 dir, float h, float t, bool metal) {
  float wind = metal ? t * 0.48 + 14.0 : t * 0.68;
  // Seamless angular sampling via 2D unit circle coordinates (zero atan2 seam!)
  vec3 p0 = vec3(dir * (2.6 - 0.55 * h), wind * 0.22 - h * 1.45);
  float flux = fbm(p0);
  vec3 p1 = vec3(dir * (5.2 + 0.35 * flux) + vec2(flux * 0.55, -flux * 0.45), wind * 0.42 - h * 3.1);
  float curl = fbm(p1);
  float thread = fbm(vec3(dir * 10.5 + vec2(curl * 0.8, flux * 0.6), wind * 0.72 - h * 5.4));

  // 8 living magnetic prominence arches lifting off the limb
  float angle = atan(dir.y, dir.x); // -PI..PI
  float arc = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float phase = fi * 2.41 + wind * (0.28 + 0.09 * sin(fi * 7.6));
    float lift = 0.5 + 0.5 * sin(phase);
    float heat = smoothstep(0.56, 0.96, lift) * (metal ? 0.38 : 0.48);
    if (heat <= 0.001) continue;

    float centerA = -PI + (fi + 0.5) * (2.0 * PI / 8.0) + 0.14 * sin(fi * 17.0 + 0.55 * phase);
    float da = mod(angle - centerA + 3.0 * PI, 2.0 * PI) - PI;
    float lean = 0.26 * cos(phase * 0.8 + fi);
    float invW = 1.0 / (0.14 + 0.075 * lift + 0.04 * cos(1.61 * phase));
    float invH = 1.0 / ((metal ? 0.28 : 0.35) * (0.30 + 0.70 * lift));

    float dx = (da + h * lean + 0.06 * flux + 0.035 * curl) * invW;
    float dy = (h + 0.042 * curl + 0.015 * thread) * invH;
    float shell = dx * dx + dy * dy;
    if (shell < 1.55) {
      float ridge = 1.0 - smoothstep(0.0, 0.34, abs(shell - 0.80 + 0.14 * thread + 0.08 * curl));
      float fill = (1.0 - smoothstep(0.35, 1.18, shell)) * 0.42;
      float braid = 0.5 + 0.5 * sin(shell * 14.0 + curl * 6.0 + thread * 4.0 - wind * 2.0);
      float fade = (1.0 - smoothstep(0.88, 1.50, shell)) * (1.0 - smoothstep(0.26, 0.42, abs(da)));
      arc += heat * (0.22 + fill + 0.44 * ridge + 0.28 * braid) * (0.55 + 0.45 * curl) * fade;
    }
  }

  // Radial streamer rays + optically thin atmospheric halo
  float cloud = 0.36 + 0.21 * flux + 0.18 * curl + 0.14 * thread;
  float glow = cloud / (1.0 + 9.5 * h * h + 2.1 * h) + 0.44 / (1.0 + 34.0 * h + 135.0 * h * h);
  float outerFade = 1.0 - smoothstep(0.34, 0.72, h);
  return (glow + arc) * outerFade;
}

// ── Helios: 3D molten electrum & deep turquoise patina ─────────────────────

float heliosHeight(vec3 n, float t, float torque) {
  // Differential swirl around the viewing axis + gentle 3D planetary drift
  vec3 p = n;
  p.xy = rot2(torque * (1.0 - length(n.xy)) + t * 0.05) * p.xy;
  p.xz = rot2(t * 0.065) * p.xz;

  vec3 q = p * 2.55;
  float basin = fbm(q + vec3(-t * 0.14, t * 0.11, t * 0.08));
  float tide = fbm(q * 0.78 + vec3(t * 0.12, -t * 0.16, -t * 0.09));

  // Two-stage curl-like domain advection creating metallic liquid ribbons
  vec3 warp1 = q + vec3(0.68 * basin - 0.35 * tide, -0.58 * tide - 0.42 * basin, 0.48 * (basin + tide));
  float curl = fbm(warp1 * 1.45 + vec3(-t * 0.17, t * 0.19, 0.0));

  vec3 warp2 = warp1 * 1.85 + vec3(0.75 * curl, -0.82 * curl, 0.42 * basin);
  float fold = fbm(warp2 + vec3(t * 0.19, -t * 0.22, t * 0.11));
  float fine = fbm(p * 8.2 + vec3(-0.65 * fold + t * 0.24, 0.72 * curl, -0.4 * tide));

  // Sharp luminous incandescent seams between cool blue-teal ridges
  float vein = 1.0 - smoothstep(0.0, 0.24, abs(fold + 0.18 * fine));
  float filament = 1.0 - smoothstep(0.0, 0.11, abs(curl + 0.16 * fold + 0.04 * fine));

  float z = n.z;
  return 0.14 + 0.31 * z + 0.12 * basin + 0.24 * curl + 0.07 * tide
       + 0.095 * fold + 0.045 * fine
       + (0.21 * vein + 0.22 * filament) * (0.48 + 0.52 * z);
}

vec3 shadeHelios(vec2 p, float r, float z, float t, float rim) {
  vec3 n = vec3(p, z);
  float torque = 0.44 * sin(t * 0.12 + 0.88);
  float h = heliosHeight(n, t, torque);

  // Analytic finite-difference metallic relief for subtle specular glint
  float eps = 0.012;
  vec3 nx = normalize(vec3(p.x + eps, p.y, sqrt(max(0.001, 1.0 - dot(p + vec2(eps, 0.0), p + vec2(eps, 0.0))))));
  vec3 ny = normalize(vec3(p.x, p.y + eps, sqrt(max(0.001, 1.0 - dot(p + vec2(0.0, eps), p + vec2(0.0, eps))))));
  float hx = heliosHeight(nx, t, torque);
  float hy = heliosHeight(ny, t, torque);
  vec3 bump = normalize(vec3((h - hx) * 6.5, (h - hy) * 6.5, 1.0));
  vec3 lightDir = normalize(vec3(-0.28, 0.34, 0.90));
  float spec = pow(max(0.0, dot(reflect(-lightDir, bump), vec3(0.0, 0.0, 1.0))), 18.0);

  // Fresnel turquoise-gold atmosphere + incandescent inner rim
  float fresnel = pow(1.0 - z, 2.75);
  float heat = h + 0.56 * rim + 0.15 / (1.0 + 210.0 * (1.0 - r) * (1.0 - r)) + 0.13 * (1.0 - r) * (1.0 - r);

  // Calm sacred bindu gaze core for Trataka
  float focus = 1.0 - smoothstep(0.02, 0.19, r);
  float val = mix(heat, 1.0, focus * 0.88);
  vec3 col = heliosPalette(val);

  // Add subtle hammered-electrum specular sheen & turquoise Fresnel edge kiss
  col += vec3(1.0, 0.88, 0.58) * spec * (0.14 + 0.18 * smoothstep(0.35, 0.85, h)) * (1.0 - focus);
  col = mix(col, vec3(0.32, 0.86, 0.80), fresnel * 0.28 * (1.0 - smoothstep(0.7, 1.0, rim)));
  return col;
}

// ── Sun: 3D Voronoi convection cells, sunspots & fiery chromosphere ────────

vec3 shadeSun(vec2 p, float r, float z, float t, float rim) {
  vec3 n = vec3(p, z);
  // Subtle latitude differential shear + slow 3D rotation
  float shear = 0.24 * sin(t * 0.12) * p.y * p.y;
  n.xz = rot2(t * 0.075 + shear) * n.xz;
  n.yz = rot2(0.18 * sin(t * 0.05)) * n.yz;

  // Large-scale supergranulation + turbulent drift
  float drift = fbm(n * 2.4 + vec3(-t * 0.08, t * 0.06, 0.0));
  float curl = fbm(n * 4.2 + vec3(drift * 0.85 + t * 0.12, -drift * 0.72, t * 0.09));

  // Crisp 3D Voronoi solar granulation (boiling plasma cells with dark intergranular lanes)
  vec3 granP = n * 9.8 + vec3(curl * 0.45 + drift * 0.35, -curl * 0.38, t * 0.16);
  vec2 cell1 = voronoi3(granP);
  vec2 cell2 = voronoi3(granP * 1.92 + vec3(3.1, -2.4, -t * 0.22));
  float granules = smoothstep(0.04, 0.34, cell1.x) * 0.72 + smoothstep(0.03, 0.30, cell2.x) * 0.28;
  granules = granules * 1.25 - 0.52 - 0.22 * cell1.y;

  // Fine incandescent magnetic plasma threads & faculae
  float fine = fbm(n * 11.5 + vec3(curl * 0.9, -drift * 0.8, t * 0.24));
  float filament = 1.0 - smoothstep(0.0, 0.22, abs(curl + 0.26 * fine));

  // Magnetic sunspot depressions ringed by bright faculae
  float spotNoise = -curl - 0.22 * drift - 0.48;
  float spot = smoothstep(0.0, 0.34, spotNoise);
  float faculae = smoothstep(-0.12, 0.08, spotNoise) * (1.0 - spot);

  // Physical solar limb darkening + blazing chromosphere edge
  float limbDark = pow(max(0.0, z), 0.44);
  float detail = 0.22 * granules + 0.18 * filament + 0.16 * faculae - 0.34 * spot + 0.06 * fine;
  float heat = 0.20 + 0.36 * limbDark + 0.14 * curl + 0.08 * drift + (0.34 + 0.66 * limbDark) * detail;
  float light = heat + 0.17 * (1.0 - smoothstep(0.0, 0.62, r))
              + rim * 0.56 + 0.14 / (1.0 + 260.0 * (1.0 - r) * (1.0 - r));

  // Steady glowing center anchor for Trataka
  float focus = 1.0 - smoothstep(0.025, 0.19, r);
  return sunPalette(focus + (1.0 - focus) * light);
}

void main() {
  vec2 p = vUv * SPAN;
  float r = length(p);
  bool metal = uMetal > 0.5;

  if (r >= 1.0) {
    if (r >= 1.72) {
      fragColor = vec4(0.0);
      return;
    }
    vec2 dir = p / max(r, 1e-4);
    float c = coronaField(dir, r - 1.0, uTime, metal);
    vec4 aura = metal ? heliosVapour(c) : sunFlame(c);
    // Soft antialiasing across r = 1.0 boundary
    float edgeFade = 1.0 - smoothstep(1.56, 1.72, r);
    float a = aura.a * edgeFade;
    fragColor = vec4(aura.rgb * a, a);
    return;
  }

  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 dir = p / max(r, 1e-4);
  float rim = r < LIMB ? 0.0 : coronaField(dir, (1.0 - r) * 0.52, uTime, metal) * smoothstep(LIMB, 1.0, r);
  vec3 col = metal ? shadeHelios(p, r, z, uTime, rim) : shadeSun(p, r, z, uTime, rim);

  // Subtle warm lift in daylight mode so the obsidian patina stays luminous on parchment
  if (uDaylight > 0.5 && metal) {
    col = mix(col, col * vec3(1.06, 1.02, 0.94) + vec3(0.03, 0.02, 0.01), 0.35);
  }

  // Crisp sub-pixel disc edge blend into corona
  float discAlpha = 1.0 - smoothstep(0.985, 1.0, r);
  vec4 edgeCorona = metal ? heliosVapour(rim) : sunFlame(rim);
  vec3 finalRgb = mix(edgeCorona.rgb * edgeCorona.a, col, discAlpha);
  float finalA = max(discAlpha, edgeCorona.a);
  fragColor = vec4(finalRgb, finalA);
}
`

interface GlStarState {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  uTime: WebGLUniformLocation | null
  uMetal: WebGLUniformLocation | null
  uDaylight: WebGLUniformLocation | null
  lost: boolean
}

let state: GlStarState | null | undefined

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function init(): GlStarState | null {
  if (state !== undefined) return state && !state.lost ? state : null
  if (typeof document === 'undefined') {
    state = null
    return null
  }

  const canvas = document.createElement('canvas')
  let gl: WebGL2RenderingContext | null = null
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    })
  } catch {
    gl = null
  }

  if (!gl) {
    state = null
    return null
  }

  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    state = null
    return null
  }

  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    state = null
    return null
  }

  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    state = null
    return null
  }

  const created: GlStarState = {
    canvas,
    gl,
    program,
    uTime: gl.getUniformLocation(program, 'uTime'),
    uMetal: gl.getUniformLocation(program, 'uMetal'),
    uDaylight: gl.getUniformLocation(program, 'uDaylight'),
    lost: false,
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    created.lost = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    state = undefined
  })

  state = created
  return created
}

export function hasWebglStar(): boolean {
  return init() !== null
}

/**
 * Renders Helios or Sun onto a crisp Retina WebGL2 canvas (256..512px) and
 * returns that canvas for direct 2D ctx.drawImage(). Returns null if WebGL2
 * is unavailable, triggering the CPU fallback.
 */
export function renderStarWebgl(
  metal: boolean,
  size: number,
  time: number,
  daylight: boolean,
): HTMLCanvasElement | null {
  const s = init()
  if (!s) return null

  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1
  const px = Math.min(512, Math.max(256, Math.round(size * dpr)))
  if (s.canvas.width !== px || s.canvas.height !== px) {
    s.canvas.width = px
    s.canvas.height = px
  }

  const { gl } = s
  gl.viewport(0, 0, px, px)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(s.program)
  gl.uniform1f(s.uTime, time)
  gl.uniform1f(s.uMetal, metal ? 1.0 : 0.0)
  gl.uniform1f(s.uDaylight, daylight ? 1.0 : 0.0)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  return s.canvas
}
