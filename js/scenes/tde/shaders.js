// 65,000-Particle GPU Tidal Disruption Event (TDE) Hydrodynamic Debris Generator & Shaders
// Models continuous physical transition:
//   Intact Star -> Roche Limit Crossing -> Spaghettification -> Pericenter Shock -> Bound Accretion Disk + Unbound Ejecta Tail

export function createTDEDebrisMesh(gl, count = 65000) {
  let s = 20190919;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-7, rand()))) * Math.cos(Math.PI * 2 * rand());

  // aInit: (localX, localY, localZ, bindingEnergy [-1 = tightly bound inner side, +1 = unbound outer tail])
  // aMeta: (size, lum, seed, layer: 0=core/stream, 1=outer corona wisps)
  const init = new Float32Array(count * 4);
  const meta = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    // Sample spherical stellar interior (denser toward stellar core!)
    const r = Math.pow(rand(), 0.58);
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    const lx = r * Math.sin(ph) * Math.cos(th);
    const ly = r * Math.cos(ph);
    const lz = r * Math.sin(ph) * Math.sin(th);

    // Binding energy across the star diameter at Roche crossing:
    // Particles on the side facing the BH (binding < 0) are gravitationally bound & wind into an accretion disk;
    // Particles on the far side (binding > 0) gain orbital energy & escape along a sweeping hyperbolic tidal tail!
    const binding = Math.max(-1.0, Math.min(1.0, lx * 0.85 + gauss() * 0.28));

    const isWisp = rand() < 0.22;
    const size = isWisp ? (2.2 + rand() * 3.0) : (0.85 + Math.pow(rand(), 2.8) * 2.2);
    const lum = isWisp ? (0.16 + rand() * 0.25) : (0.45 + Math.pow(rand(), 2.4) * 2.4);

    init[i * 4 + 0] = lx;
    init[i * 4 + 1] = ly;
    init[i * 4 + 2] = lz;
    init[i * 4 + 3] = binding;

    meta[i * 4 + 0] = size;
    meta[i * 4 + 1] = lum;
    meta[i * 4 + 2] = rand();
    meta[i * 4 + 3] = isWisp ? 1.0 : 0.0;
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const iBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, iBuf);
  gl.bufferData(gl.ARRAY_BUFFER, init, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const mBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mBuf);
  gl.bufferData(gl.ARRAY_BUFFER, meta, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, count };
}

// =============================================================================
// 1. GPU Hydrodynamic TDE Spaghettification & Accretion Stream Vertex/Fragment Shaders
// =============================================================================
export const TDE_DEBRIS_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aInit; // (lx, ly, lz, binding [-1..+1])
layout(location = 1) in vec4 aMeta; // (size, lum, seed, isWisp)

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uPhase;        // 0.0 (approaching intact star) -> 1.0 (full eccentric disk + unbound tail)
uniform float uTime;         // continuous turbulence shimmer time
uniform float uTidalStretch;
uniform float uStarTemp;
uniform float uShockGlow;
uniform float uViewportHeight;

out vec3 vColor;
out float vIsWisp;

// Physical Blackbody RGB from Kelvin
vec3 blackbody(float kelvin) {
  float t = clamp(kelvin, 1200.0, 28000.0) / 100.0;
  vec3 c;
  c.r = t <= 66.0 ? 1.0 : clamp(1.292936 * pow(t - 60.0, -0.13320476), 0.0, 1.0);
  c.g = t <= 66.0 ? clamp(0.39008157 * log(max(t, 1.0)) - 0.63184144, 0.0, 1.0)
                  : clamp(1.1298908 * pow(t - 60.0, -0.07551485), 0.0, 1.0);
  c.b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : clamp(0.54320679 * log(max(t - 10.0, 1.0)) - 1.19625408, 0.0, 1.0));
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

// Parabolic/Hyperbolic pericenter orbital trajectory around BH at origin (pericenter Rp = 5.4 along +X)
vec3 pericenterOrbit(float s, float rp, float ecc) {
  // True anomaly nu sweeping from incoming (-2.3 rad) through pericenter (0) to outgoing/winding (+nu)
  float r = rp * (1.0 + ecc) / max(1.0 + ecc * cos(s), 0.14);
  return vec3(cos(s) * r, 0.0, sin(s) * r);
}

void main() {
  vec3 lpos = aInit.xyz;
  float binding = aInit.w; // -1 = most tightly bound (falls in fastest), +1 = unbound escaping tail
  float size = aMeta.x;
  float lum = aMeta.y;
  float seed = aMeta.z;
  float isWisp = aMeta.w;

  // Star center progresses from incoming (phase=0 -> s=-2.15) through Roche pericenter (phase=0.30 -> s=0.0)
  // and continues orbiting & stretching through phase=1.0!
  float disrupt = smoothstep(0.16, 0.36, uPhase);
  float postPeri = max(uPhase - 0.28, 0.0);

  vec3 pos;
  float tempBoost = 1.0;
  float shockFactor = 0.0;

  if (binding < 0.05) {
    // ---- BOUND STELLAR DEBRIS (52% of star): whips around pericenter & winds into blazing accretion torus! ----
    float boundTight = clamp(-binding, 0.0, 1.0); // 1 = innermost plunge, 0 = loosely bound outer arc

    // Before disruption: intact sphere riding incoming parabolic path
    float sStar = mix(-2.05, 0.15, clamp(uPhase / 0.34, 0.0, 1.0));
    vec3 starCenter = pericenterOrbit(sStar, 6.2, 0.96);
    vec3 intactPos = starCenter + lpos * 1.95;

    // After disruption: each fluid element winds around BH with angular speed depending on binding energy!
    float wrapRate = (1.6 + 5.8 * boundTight) * uTidalStretch;
    float sDebris = 0.15 + postPeri * wrapRate * 2.7 + lpos.x * 0.45 * disrupt;

    // Circularization decay: radius relaxes smoothly from eccentric tidal loop toward a turbulent inner accretion ring!
    float ecc = mix(0.86, 0.18 + 0.28 * (1.0 - boundTight), smoothstep(0.0, 0.65, postPeri * (0.6 + boundTight)));
    float targetR = mix(4.8, 14.2, 1.0 - boundTight) + lpos.z * (1.1 + 2.4 * postPeri);
    float rOrb = targetR * (1.0 + ecc * 0.45 * cos(sDebris * 0.92 + seed * 1.8));
    rOrb = max(rOrb, 4.15); // Keep clean ISCO gap outside Event Horizon shadow

    // Relativistic precession + vertical stream compression at pericenter & puffing into turbulent disk
    float thickness = mix(0.32, 1.45, smoothstep(0.05, 0.60, postPeri)) * (0.4 + 0.6 * (1.0 - boundTight));
    float ySwirl = lpos.y * thickness + sin(sDebris * 2.0 + seed * 6.28) * 0.35 * postPeri;

    // Slight orbital swirl animation even when phase is paused at a dramatic frame
    float liveSpin = uTime * (0.35 + 0.9 * boundTight) * smoothstep(0.25, 0.55, uPhase);
    float ang = sDebris + liveSpin * 0.25;

    vec3 streamPos = vec3(cos(ang) * rOrb, ySwirl, sin(ang) * rOrb);
    pos = mix(intactPos, streamPos, disrupt);

    // Self-intersection relativistic shock flash right where incoming & returning streams collide!
    float shockDiff = (rOrb - 6.8) / 2.6;
    float shockZone = exp(-(shockDiff * shockDiff)) * smoothstep(0.26, 0.52, uPhase);
    shockFactor = shockZone * (0.65 + 0.35 * sin(sDebris * 3.0 - uTime * 3.5 + seed * 10.0));
    tempBoost = mix(1.0, 1.65, shockZone) * (0.85 + 0.45 * boundTight);
  } else {
    // ---- UNBOUND TIDAL EJECTA TAIL (48% of star): flings outward into deep space in a glowing curved crescent! ----
    float esc = clamp(binding, 0.0, 1.0);
    float sStar = mix(-2.05, 0.15, clamp(uPhase / 0.34, 0.0, 1.0));
    vec3 starCenter = pericenterOrbit(sStar, 6.2, 0.96);
    vec3 intactPos = starCenter + lpos * 1.95;

    // Sweeping hyperbolic escape arc curving dramatically away from pericenter
    float tailGrow = postPeri * (1.0 + 1.55 * esc) * uTidalStretch;
    float sTail = 0.15 + min(tailGrow * 2.15, 2.35);
    float rTail = 6.2 + pow(max(tailGrow, 0.0), 1.38) * 28.0 + lpos.z * (0.9 + 2.8 * tailGrow);
    float yTail = lpos.y * (0.5 + 2.1 * tailGrow) + sin(sTail * 3.0 + seed * 6.0) * 0.35 * tailGrow;

    vec3 tailPos = vec3(cos(sTail) * rTail, yTail, sin(sTail) * rTail);
    pos = mix(intactPos, tailPos, disrupt);

    // Unbound debris cools dramatically from molten gold -> deep crimson-amber as it expands into space!
    tempBoost = clamp(1.05 - tailGrow * 0.58, 0.34, 1.10);
  }

  gl_Position = uViewProj * vec4(pos, 1.0);

  float dist = max(length(pos - uCamPos), 2.5);
  float px = (size * uViewportHeight * (isWisp > 0.5 ? 0.14 : 0.095)) / dist;
  gl_PointSize = clamp(px, isWisp > 0.5 ? 2.2 : 1.1, isWisp > 0.5 ? 14.0 : 8.5);

  // Temperature-driven blackbody plasma color + incandescent golden-white shock highlight
  vec3 bb = blackbody(uStarTemp * tempBoost);
  vec3 shockCol = vec3(1.65, 1.18, 0.68) * shockFactor * uShockGlow * 0.55;
  float fadeOuter = clamp(38.0 / (length(pos) + 14.0), 0.28, 1.25);
  vColor = (bb * lum * fadeOuter * (isWisp > 0.5 ? 0.16 : 0.36) + shockCol * lum * 0.26);
  vIsWisp = isWisp;
}
`;

export const TDE_DEBRIS_FRAG = `#version 300 es
precision highp float;

in vec3 vColor;
in float vIsWisp;
out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 >= 1.0) discard;
  float r = sqrt(r2);

  float g = vIsWisp > 0.5
    ? exp(-r2 * 3.8) * smoothstep(1.0, 0.2, r)
    : (exp(-r2 * 15.0) + exp(-r * 4.0) * 0.35) * smoothstep(1.0, 0.7, r);

  fragColor = vec4(vColor * g, 1.0);
}
`;

// =============================================================================
// 2. Central Supermassive Black Hole Shadow + Razor-Thin Photon Ring Sphere Shader
// =============================================================================
export const TDE_BH_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  // Unit sphere centered at origin: local aPos is the exact outward normal!
  vWorldNorm = normalize(aPos);
  gl_Position = uViewProj * wp;
}
`;

export const TDE_BH_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uGlow;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  // Pitch-black Event Horizon shadow interior + razor-thin blazing amber-gold relativistic Photon Ring!
  float rim = pow(max(1.0 - ndv, 0.0), 8.5);
  float innerRing = pow(max(1.0 - ndv, 0.0), 18.0);
  vec3 photonRing = (vec3(2.2, 0.92, 0.25) * rim + vec3(2.8, 2.1, 1.2) * innerRing) * uGlow;
  fragColor = vec4(photonRing, 1.0);
}
`;
