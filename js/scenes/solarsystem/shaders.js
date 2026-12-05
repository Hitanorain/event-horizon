// Cinematic WebGL2 GLSL 300 es Shaders for the Solar System Scene
// Includes: Deep Space Skybox, Volumetric Sun Corona, 17-Archetype Dynamic-LOD Planetary Surface Shader,
// Rayleigh Atmosphere Shell, Analytic-Shadow Ring System, Instanced 3D Asteroid Belt, and Orbit Paths.

const NOISE_GLSL = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash32(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));

  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p, int octaves) {
  float v = 0.0;
  float a = 0.5;
  mat3 m = mat3(
     0.80,  0.60,  0.00,
    -0.60,  0.80,  0.00,
     0.00,  0.00,  1.00
  );
  for (int i = 0; i < 6; i++) {
    if (i >= octaves) break;
    v += a * noise3(p);
    p = m * p * 2.06 + vec3(11.3, 7.1, 4.9);
    a *= 0.5;
  }
  return v;
}

float ridgedFbm(vec3 p, int octaves) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    if (i >= octaves) break;
    float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
    v += a * n * n;
    p = p * 2.12 + vec3(5.7, 9.2, 3.4);
    a *= 0.5;
  }
  return v;
}

// 3D Cellular Crater field (returns x = crater height profile, y = rim highlight, z = distance)
vec3 craterField(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float minD = 8.0;
  float secondD = 8.0;

  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 o = hash33(i + g);
        vec3 r = g + o - f;
        float d = dot(r, r);
        if (d < minD) {
          secondD = minD;
          minD = d;
        } else if (d < secondD) {
          secondD = d;
        }
      }
    }
  }
  float d = sqrt(minD);
  // Bowl depression + raised rim around d ~ 0.42
  float bowl = smoothstep(0.0, 0.42, d);
  float rim = exp(-pow((d - 0.44) / 0.11, 2.0));
  float height = mix(-0.45, 0.0, bowl) + rim * 0.28;
  return vec3(height, rim, d);
}
`;

// =============================================================================
// 1. Deep-Space Cubed-Sphere Starfield & Milky Way Skybox
// =============================================================================
export const SKYBOX_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform mat3 uCamBasis;
uniform float uTanHalfFov;

${NOISE_GLSL}

vec3 starLayer(vec3 dir, float scale, float density, float lumScale) {
  vec3 a = abs(dir);
  vec2 faceUv;
  float faceId;
  if (a.x >= a.y && a.x >= a.z) {
    faceUv = dir.yz / a.x;
    faceId = dir.x > 0.0 ? 0.0 : 1.0;
  } else if (a.y >= a.x && a.y >= a.z) {
    faceUv = dir.xz / a.y;
    faceId = dir.y > 0.0 ? 2.0 : 3.0;
  } else {
    faceUv = dir.xy / a.z;
    faceId = dir.z > 0.0 ? 4.0 : 5.0;
  }

  vec2 grid = faceUv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid);
  vec2 seed = cell + vec2(faceId * 131.0, faceId * 277.0);
  vec3 rnd = hash32(seed);
  if (rnd.z > density) return vec3(0.0);

  vec2 center = 0.18 + 0.64 * rnd.xy;
  float d = length(f - center);
  float mag = pow(hash12(seed + 17.3), 4.0);
  float rad = mix(0.028, 0.088, mag);
  float core = exp(-(d * d) / max(rad * rad * 0.25, 1e-5));
  float halo = exp(-d / max(rad * 0.9, 1e-4)) * 0.25 * mag;

  float t = hash12(seed + 53.1);
  vec3 col = mix(vec3(1.0, 0.72, 0.48), vec3(0.72, 0.86, 1.0), t);
  return col * (core + halo) * (0.14 + 3.2 * mag) * lumScale;
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec3 dir = normalize(
    uCamBasis[2] +
    uCamBasis[0] * (ndc.x * aspect * uTanHalfFov) +
    uCamBasis[1] * (ndc.y * uTanHalfFov)
  );

  vec3 col = vec3(0.002, 0.003, 0.007);

  // Diagonal Milky Way galactic band
  mat3 galRot = mat3(
     0.82,  0.48, -0.31,
    -0.41,  0.86,  0.29,
     0.40, -0.11,  0.91
  );
  vec3 gDir = normalize(galRot * dir);
  float band = exp(-abs(gDir.y) * 5.6);
  float n1 = fbm(gDir * 2.8 + vec3(1.4, -0.5, 2.2), 4);
  float n2 = fbm(gDir * 7.2 + vec3(-2.3, 1.8, 0.6), 3);
  float dust = smoothstep(0.36, 0.70, n2) * exp(-abs(gDir.y) * 12.0);
  vec3 mw = mix(vec3(0.08, 0.14, 0.28), vec3(0.42, 0.28, 0.18), n1) * band * (0.35 + 0.9 * n1);
  mw *= (1.0 - 0.72 * dust);
  col += mw * 0.42;

  float mwBoost = 1.0 + 0.8 * exp(-abs(gDir.y) * 4.5);
  col += starLayer(dir, 36.0, 0.055, 1.25);
  col += starLayer(dir, 82.0, 0.11 * mwBoost, 0.78);
  col += starLayer(dir, 165.0, 0.18 * mwBoost, 0.36);

  fragColor = vec4(col, 1.0);
}
`;

// =============================================================================
// 2. Volumetric Sun Corona & Prominence Halo Billboard
// =============================================================================
export const SUN_CORONA_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad;
out vec2 vLocal;

uniform mat4 uViewProj;
uniform vec3 uSunRelPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uCoronaRadius;

void main() {
  vLocal = aQuad;
  vec3 worldPos = uSunRelPos + (uCamRight * aQuad.x + uCamUp * aQuad.y) * uCoronaRadius;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

export const SUN_CORONA_FRAG = `#version 300 es
precision highp float;

in vec2 vLocal;
out vec4 fragColor;

uniform float uTime;
uniform float uInnerRatio;    // sunRadius / coronaRadius
uniform float uCoronaStrength;
uniform float uSolarActivity;

${NOISE_GLSL}

void main() {
  float r = length(vLocal);
  if (r > 1.0) discard;

  float ang = atan(vLocal.y, vLocal.x);
  // Crisp chromospheric fiery spicules tightly hugging the solar limb
  float spiculeNoise = noise3(vec3(cos(ang) * 18.0, sin(ang) * 18.0, uTime * 1.4));
  float spiculeNoise2 = noise3(vec3(cos(ang) * 34.0, sin(ang) * 34.0, -uTime * 2.1));
  float spiculeReach = uInnerRatio * (1.035 + (0.045 * spiculeNoise + 0.025 * spiculeNoise2) * uSolarActivity);
  float spiculeBand = smoothstep(spiculeReach, uInnerRatio * 0.98, r) * smoothstep(uInnerRatio * 0.90, uInnerRatio * 1.00, r);

  // Delicate, physically restrained radial coronal magnetic streamers (never obscures Mercury!)
  float rays1 = noise3(vec3(cos(ang) * 4.2, sin(ang) * 4.2, uTime * 0.14 + r * 2.8));
  float rays2 = noise3(vec3(cos(ang * 2.0) * 6.8, sin(ang * 2.0) * 6.8, -uTime * 0.18 + r * 4.0));
  float streamer = 0.55 + 0.55 * rays1 + 0.30 * rays2;

  float d = max(r - uInnerRatio * 0.97, 0.0) / max(1.0 - uInnerRatio * 0.97, 0.05);
  float tightRim = exp(-d * 14.0) * 1.15;
  float outerHalo = exp(-d * 4.4) * 0.34 * streamer;
  float softEdge = smoothstep(1.0, 0.42, r);

  vec3 colSpicule = vec3(2.2, 0.48, 0.08) * spiculeBand * (0.7 + 0.8 * spiculeNoise) * uSolarActivity;
  vec3 colInner = vec3(1.55, 1.05, 0.48);
  vec3 colOuter = vec3(0.95, 0.38, 0.10);
  vec3 corona = mix(colOuter, colInner, exp(-d * 5.5)) * (tightRim + outerHalo) * softEdge * uCoronaStrength;

  fragColor = vec4(corona + colSpicule, 1.0);
}
`;

// =============================================================================
// 2b. 3D Solar Prominence Magnetic Loops & Eruptive Fire Tongues
//     Supports realistic dual lifecycles:
//     - Quiescent loops (long-lived magnetic arches with coronal rain flow)
//     - Eruptive prominences & fire jets (rise -> extend -> arc/break -> fall/dissipate -> dormant)
// =============================================================================
export const PROMINENCE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec3 aMeta; // (phaseSeed, loopType, intensity)

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uSolarActivity;

out vec2 vUv;
out vec3 vMeta;
out float vCycle;      // 0..1 normalized lifecycle phase
out float vIsEruptive; // 1.0 = transient eruptive, 0.0 = long-lived quiescent

void main() {
  vUv = aUv;
  vMeta = aMeta;

  float u = aUv.x;
  float seed = aMeta.x;
  float isJet = aMeta.y;
  // All fire jets + ~60% of magnetic arches are transient eruptive events; ~40% are long-lived quiescent arches
  float isEruptive = (isJet > 0.5 || fract(seed * 0.371) < 0.62) ? 1.0 : 0.0;
  vIsEruptive = isEruptive;

  // Independent eruption cycle (10s - 20s period, staggered across active regions)
  float period = isJet > 0.5 ? (9.5 + fract(seed * 0.73) * 7.5) : (14.0 + fract(seed * 0.53) * 10.0);
  float cycle = fract(uTime / period + fract(seed * 0.19));
  vCycle = cycle;

  vec3 baseDir = normalize(aPos);
  float baseR = length(aPos);
  float heightAbove = max(baseR - 0.985, 0.0);
  float archMask = isJet > 0.5 ? u : sin(u * 3.14159265);

  float heightScale = 1.0;
  float sway = 0.0;

  if (isEruptive > 0.5) {
    // Active window: cycle in [0.0, 0.68], dormant in [0.68, 1.0]
    float t = clamp(cycle / 0.68, 0.0, 1.0);
    // Rapid explosive launch (0..0.32), crest & drift/expand (0.32..0.72), collapse or detach (0.72..1.0)
    float rise = smoothstep(0.0, 0.34, t);
    float settle = isJet > 0.5
      ? (1.0 + 0.35 * smoothstep(0.30, 0.95, t)) // Eruptive flame tongue whips & stretches outward as it dissipates
      : (1.0 - 0.32 * smoothstep(0.62, 1.0, t)); // Arch crests then partially slumps back under gravity
    heightScale = mix(0.08, 1.18, rise) * settle;
    sway = sin(uTime * 1.9 + seed + u * 5.2) * 0.032 * archMask * rise * uSolarActivity;
  } else {
    // Quiescent prominence: persistent magnetic arch with gentle slow breathing
    heightScale = 0.92 + 0.10 * sin(uTime * 0.45 + seed * 1.7);
    sway = sin(uTime * 0.9 + seed + u * 4.5) * 0.018 * archMask * uSolarActivity;
  }

  float newR = 0.985 + heightAbove * heightScale;
  vec3 p = baseDir * newR;
  p.y += sway;

  gl_Position = uViewProj * (uModel * vec4(p, 1.0));
}
`;

export const PROMINENCE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vMeta;
in float vCycle;
in float vIsEruptive;

out vec4 fragColor;

uniform float uTime;
uniform float uSolarActivity;

${NOISE_GLSL}

void main() {
  if (uSolarActivity <= 0.01) discard;

  float u = vUv.x;       // 0..1 along arch or flame jet
  float v = abs(vUv.y);  // 0 at center spine, 1 at ribbon edge
  float seed = vMeta.x;
  float isJet = vMeta.y;
  float strength = vMeta.z;

  float lifeAlpha = 1.0;
  float coolFactor = 0.0;
  float frontMask = 1.0;

  if (vIsEruptive > 0.5) {
    // Dormant period: completely invisible until next magnetic reconnection burst!
    if (vCycle > 0.68) discard;
    float t = vCycle / 0.68; // 0..1 across active eruption

    // Leading plasma front shoots along the trajectory (0 -> 1) during eruption launch
    float frontPos = smoothstep(0.0, 0.42, t) * 1.15;
    frontMask = smoothstep(frontPos, max(frontPos - 0.28, 0.0), u);

    // Trailing detachment & dissipation as plasma falls back or disperses into the corona
    float tailCut = smoothstep(0.50, 0.98, t) * 0.92;
    float detachMask = isJet > 0.5
      ? smoothstep(tailCut * 0.85, tailCut * 0.85 + 0.22, u) // Jet detaches from base and fades outward
      : 1.0;

    float fadeIn = smoothstep(0.0, 0.12, t);
    float fadeOut = 1.0 - smoothstep(0.56, 1.0, t);
    lifeAlpha = fadeIn * fadeOut * detachMask;
    coolFactor = smoothstep(0.52, 1.0, t); // Cools from incandescent gold to deep crimson embers before vanishing!

    if (lifeAlpha * frontMask < 0.01) discard;
  } else {
    // Long-lived quiescent prominence: steady gentle coronal-rain luminosity
    lifeAlpha = 0.58 + 0.22 * sin(uTime * 0.55 + seed * 2.1);
  }

  // Plasma streaming along magnetic field lines (coronal rain on quiescent loops / rapid ejection on bursts)
  float flowSpeed = isJet > 0.5 ? 1.85 : (vIsEruptive > 0.5 ? 1.15 : 0.48);
  vec3 flowCoord = vec3(u * 5.8 - uTime * flowSpeed + seed, v * 2.8, seed * 0.37 + uTime * 0.32);
  float n1 = fbm(flowCoord, 4);
  float n2 = noise3(vec3(u * 14.0 - uTime * flowSpeed * 1.8, v * 6.0 + n1 * 2.0, seed));

  float strands = pow(clamp(n1 * 0.85 + n2 * 0.45, 0.0, 1.0), 1.48);

  // Soft lateral Gaussian fade + turbulent flame wisps
  float edgeWarp = v + (n2 - 0.5) * 0.38;
  float lateral = exp(-edgeWarp * edgeWarp * 5.8) * smoothstep(1.0, 0.62, v);

  float endFade = isJet > 0.5
    ? smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.22, u + (n1 - 0.5) * 0.24)
    : smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.90, u);

  float density = lateral * endFade * frontMask * strands * lifeAlpha * strength * uSolarActivity;
  if (density < 0.015) discard;

  // Color shifts from incandescent gold-white during peak eruption down to cooling crimson embers as it fades
  vec3 deepFire   = vec3(0.95, 0.10, 0.02);
  vec3 orangeFire = vec3(2.20, 0.54, 0.07);
  vec3 hotCore    = vec3(2.85, 1.85, 0.62);

  vec3 col = mix(deepFire, orangeFire, smoothstep(0.15, 0.60, strands) * (1.0 - coolFactor * 0.55));
  col = mix(col, hotCore, smoothstep(0.58, 0.95, strands * lateral) * (1.0 - coolFactor * 0.85));

  fragColor = vec4(col * density * 1.45, 1.0);
}
`;

// =============================================================================
// 3. 17-Archetype Procedural Planetary & Lunar Surface Shader (Dynamic Zoom LOD)
// =============================================================================
export const PLANET_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec3 vLocalPos;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec2 vUv;

void main() {
  vLocalPos = normalize(aPos);
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = normalize(uNormalMat * aNorm);
  vUv = aUv;
  gl_Position = uViewProj * wp;
}
`;

export const PLANET_FRAG = `#version 300 es
precision highp float;

in vec3 vLocalPos;
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec2 vUv;

out vec4 fragColor;

uniform int uSurfaceId;
uniform float uTime;
uniform float uCloudSpeed;
uniform float uSurfaceDetail;
uniform float uAtmosphereGlow;
uniform float uSolarActivity;
uniform float uCamDistRatio; // camDist / planetRadius (1.15 = low-orbit surface skim!)

uniform vec3 uSunRelPos;     // Sun position in camera-centered coordinates
uniform vec3 uCamRelPos;     // Camera position in camera-centered coordinates (usually 0,0,0)
uniform vec3 uBodyRelPos;    // This body center in camera-centered coordinates
uniform float uBodyRadius;

// Saturn ring shadow uniforms (only active when uHasRingShadow > 0.5)
uniform float uHasRingShadow;
uniform vec3 uRingNormal;    // Planet's tilted +Y axis in world space
uniform float uRingInner;
uniform float uRingOuter;

// Parent planet eclipse shadow (active for moons)
uniform float uHasParentShadow;
uniform vec3 uParentRelPos;
uniform float uParentRadius;

${NOISE_GLSL}

// Screen-space derivative bump mapping (seam-free on spheres, scales cleanly with zoom!)
vec3 perturbNormal(vec3 N, float height, float strength) {
  vec3 dpdx = dFdx(vWorldPos);
  vec3 dpdy = dFdy(vWorldPos);
  float dhdx = dFdx(height);
  float dhdy = dFdy(height);

  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-9) return N;
  vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - strength * surfGrad);
}

// Analytic Saturn ring transmission factor along sun ray
float saturnRingShadow(vec3 pWorld, vec3 L) {
  if (uHasRingShadow < 0.5) return 1.0;
  float denom = dot(L, uRingNormal);
  if (abs(denom) < 1e-4) return 1.0;
  float t = dot(uBodyRelPos - pWorld, uRingNormal) / denom;
  if (t <= 0.0) return 1.0;
  vec3 hit = pWorld + L * t - uBodyRelPos;
  float r = length(hit);
  if (r < uRingInner || r > uRingOuter) return 1.0;
  float u = (r - uRingInner) / max(uRingOuter - uRingInner, 0.01);

  // Cassini Division gap lets sunlight pass cleanly through!
  float cassini = smoothstep(0.56, 0.59, u) * (1.0 - smoothstep(0.64, 0.67, u));
  float cRing = smoothstep(0.0, 0.16, u) * 0.35;
  float bRing = smoothstep(0.18, 0.24, u) * (1.0 - smoothstep(0.55, 0.58, u)) * 0.82;
  float aRing = smoothstep(0.66, 0.70, u) * (1.0 - smoothstep(0.95, 1.0, u)) * 0.58;
  float bands = 0.85 + 0.15 * sin(u * 120.0);
  float opacity = clamp((cRing + bRing + aRing) * bands * (1.0 - cassini * 0.92), 0.0, 0.88);
  return 1.0 - opacity;
}

// Analytic parent planet eclipse shadow on moons
float parentEclipseShadow(vec3 pWorld, vec3 L) {
  if (uHasParentShadow < 0.5) return 1.0;
  vec3 oc = pWorld - uParentRelPos;
  float b = dot(oc, L);
  if (b > 0.0) return 1.0; // Moon is on sunward side of parent
  float dist2 = dot(oc, oc) - b * b;
  float penumbra = uParentRadius * 0.07;
  return smoothstep(uParentRadius - penumbra, uParentRadius + penumbra, sqrt(max(dist2, 0.0)));
}

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamRelPos - vWorldPos);
  vec3 L = normalize(uSunRelPos - vWorldPos);
  vec3 p = normalize(vLocalPos);

  // Zoom LOD factor: 0.0 at solar overview -> 1.0 when zoomed right down into low orbit!
  float zoomLod = clamp(smoothstep(7.5, 1.45, uCamDistRatio), 0.0, 1.0) * uSurfaceDetail;
  int detailOct = zoomLod > 0.35 ? 6 : 4;

  // ---------------------------------------------------------------------------
  // 0: THE SUN (SDO-Grade Convective Granulation + Sunspot Umbra/Penumbra + Solar Flares + Chromosphere)
  // ---------------------------------------------------------------------------
  if (uSurfaceId == 0) {
    float ndv = max(dot(N, V), 0.0);

    // Multi-scale boiling plasma convection cells (bright rising granules + deep crimson intergranular lanes)
    vec3 q = p * 5.6 + vec3(uTime * 0.055, -uTime * 0.035, uTime * 0.045);
    float warp = fbm(q * 1.45, 4);
    float plasma = fbm(q * 3.1 + vec3(warp * 2.1), detailOct);
    float cells = 1.0 - ridgedFbm(p * 19.0 + vec3(warp * 2.4, uTime * 0.16, -warp * 1.6), 4);
    float fineGran = zoomLod > 0.02 ? (1.0 - ridgedFbm(p * 44.0 + vec3(uTime * 0.28), 3)) * zoomLod : 0.0;

    // Bipolar sunspot active regions in mid-latitudes (10 deg to 38 deg) using cellular centers for crisp dark umbrae!
    float latBelt = exp(-pow((abs(p.y) - 0.27) / 0.20, 2.0));
    vec3 spotCell = craterField(p * 4.2 + vec3(warp * 0.45, 0.0, -warp * 0.45));
    float spotActive = smoothstep(0.42, 0.66, fbm(p * 2.6 + vec3(3.1, -1.2, 0.7), 3)) * latBelt;
    float spotRad = spotCell.z;
    float umbra = (1.0 - smoothstep(0.05, 0.12, spotRad)) * spotActive;
    float penumbra = (1.0 - smoothstep(0.11, 0.23, spotRad)) * spotActive * (1.0 - umbra);
    float penFibers = 0.38 + 0.62 * noise3(p * 56.0 + vec3(warp * 4.5));

    // Blazing white-gold magnetic plage & solar flare ribbons bordering active sunspots!
    float flareNoise = ridgedFbm(p * 11.5 + vec3(uTime * 0.18, -warp * 2.2, uTime * 0.12), 4);
    float plage = smoothstep(0.36, 0.18, spotRad) * smoothstep(0.10, 0.22, spotRad) * spotActive;
    float flareRibbon = pow(flareNoise, 2.8) * (plage * 1.4 + smoothstep(0.56, 0.76, plasma) * 0.24) * (0.85 + 0.9 * uSolarActivity);

    // Physical solar limb darkening + spacecraft solar-filter contrast when zoomed in close!
    float limb = pow(ndv, 0.56);
    float closeFilter = mix(1.0, 0.68, smoothstep(10.0, 3.2, uCamDistRatio));

    vec3 laneCol  = vec3(0.30, 0.045, 0.005);
    vec3 midCol   = vec3(0.98, 0.29, 0.025);
    vec3 coreCol  = vec3(1.52, 0.86, 0.18);
    vec3 limbCol  = vec3(0.72, 0.11, 0.012);
    vec3 umbraCol = vec3(0.03, 0.008, 0.002);

    float granMix = clamp(plasma * 0.58 + cells * 0.65 + fineGran * 0.36 - 0.30, 0.0, 1.0);
    vec3 surfCol = mix(laneCol, mix(midCol, coreCol, smoothstep(0.38, 0.92, granMix)), smoothstep(0.08, 0.74, granMix));
    vec3 col = mix(limbCol, surfCol, limb) * closeFilter;

    // Apply penumbra & umbra sunspot contrast
    col = mix(col, vec3(0.28, 0.075, 0.012) * penFibers, penumbra * 0.88);
    col = mix(col, umbraCol, umbra * 0.97);

    // Super-bright solar flare ribbons & chromospheric active filaments
    col += vec3(2.3, 1.65, 0.78) * flareRibbon;

    // Fiery animated chromosphere rim glow at grazing angles
    float rimFire = noise3(p * 24.0 + vec3(uTime * 0.65, -uTime * 0.45, uTime * 0.5));
    col += vec3(1.75, 0.36, 0.05) * pow(1.0 - ndv, 3.4) * (0.70 + 0.85 * rimFire * uSolarActivity);

    fragColor = vec4(col, 1.0);
    return;
  }

  // Compute shadows from Saturn's rings or parent planet eclipses
  float shadow = saturnRingShadow(vWorldPos, L) * parentEclipseShadow(vWorldPos, L);

  vec3 albedo = vec3(0.5);
  vec3 emissive = vec3(0.0);
  float roughness = 0.85;
  float specStrength = 0.05;
  float height = 0.0;
  float bumpAmp = 0.0;
  vec3 rimTint = vec3(0.0);
  float rimAmt = 0.0;

  // ---------------------------------------------------------------------------
  // 1: MERCURY (Multi-scale Craters + Silicate Regolith)
  // ---------------------------------------------------------------------------
  if (uSurfaceId == 1) {
    float base = fbm(p * 4.0, detailOct);
    vec3 c1 = craterField(p * 5.5);
    vec3 c2 = craterField(p * 14.0 + vec3(2.1));
    float micro = zoomLod * (craterField(p * 34.0).x * 0.45 + (noise3(p * 65.0) - 0.5) * 0.25);

    height = base * 0.35 + c1.x * 0.65 + c2.x * 0.35 + micro;
    bumpAmp = 1.6 + 1.4 * zoomLod;

    vec3 darkRegolith = vec3(0.20, 0.19, 0.18);
    vec3 lightHighland = vec3(0.52, 0.49, 0.46);
    vec3 ejecta = vec3(0.72, 0.69, 0.65);
    albedo = mix(darkRegolith, lightHighland, clamp(base * 1.15 + c1.x * 0.3, 0.0, 1.0));
    albedo = mix(albedo, ejecta, clamp(c1.y * 0.55 + c2.y * 0.35, 0.0, 0.75));
    roughness = 0.94;
  }
  // ---------------------------------------------------------------------------
  // 2: VENUS (Super-Rotating Sulfuric Acid Cloud Decks + Chevron Bands)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 2) {
    float lat = p.y;
    float lon = atan(p.z, p.x) + uTime * 0.08 * uCloudSpeed;
    // Y-shaped chevron super-rotation warp
    vec3 q = vec3(cos(lon + abs(lat) * 1.8) * 2.2, lat * 4.2, sin(lon + abs(lat) * 1.8) * 2.2);
    float w = fbm(q * 1.2, 4);
    float clouds = fbm(q * 2.4 + vec3(w * 2.2, lat * 1.5, -w * 1.8), detailOct);
    float fine = zoomLod * noise3(q * 14.0 + vec3(w * 3.0)) * 0.18;

    height = clouds * 0.4 + fine;
    bumpAmp = 0.35 + 0.45 * zoomLod;

    vec3 deepAmber = vec3(0.62, 0.40, 0.18);
    vec3 goldCloud = vec3(0.92, 0.76, 0.46);
    vec3 creamTop  = vec3(0.98, 0.91, 0.72);
    albedo = mix(deepAmber, goldCloud, smoothstep(0.22, 0.65, clouds));
    albedo = mix(albedo, creamTop, smoothstep(0.60, 0.88, clouds + fine));
    rimTint = vec3(1.0, 0.78, 0.42);
    rimAmt = 0.85;
  }
  // ---------------------------------------------------------------------------
  // 3: EARTH (Continents, Mountain Relief, Specular Oceans, Swirling Clouds, Night City Lights!)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 3) {
    float cont = fbm(p * 2.8 + vec3(1.2, -0.4, 2.3), detailOct);
    float ridges = ridgedFbm(p * 6.5 + vec3(0.5, 2.1, -1.3), 4);
    float microLand = zoomLod * (ridgedFbm(p * 28.0, 3) * 0.25 + (noise3(p * 54.0) - 0.5) * 0.10);

    float seaLevel = 0.505;
    float landMask = smoothstep(seaLevel - 0.015, seaLevel + 0.015, cont);
    float elev = max(cont - seaLevel, 0.0) * 3.2 + ridges * 0.45 * landMask;

    // Latitude climate biomes: tropical emerald -> desert ochre -> boreal -> alpine snow & polar ice
    float absLat = abs(p.y);
    float moisture = fbm(p * 4.4 + vec3(-3.2, 1.1, 4.7), 4);
    float iceCap = smoothstep(0.78, 0.88, absLat + (cont - 0.5) * 0.15);

    vec3 deepOcean = vec3(0.015, 0.065, 0.18);
    vec3 shallowSea = vec3(0.03, 0.20, 0.34);
    float coast = smoothstep(seaLevel - 0.08, seaLevel, cont);
    vec3 oceanCol = mix(deepOcean, shallowSea, coast);

    vec3 forest = vec3(0.07, 0.19, 0.07);
    vec3 plains = vec3(0.24, 0.28, 0.12);
    vec3 desert = vec3(0.58, 0.46, 0.28);
    vec3 mountain = vec3(0.30, 0.27, 0.25);
    vec3 snow = vec3(0.88, 0.92, 0.96);

    float arid = smoothstep(0.10, 0.36, absLat) * (1.0 - smoothstep(0.42, 0.62, absLat)) * smoothstep(0.42, 0.68, moisture);
    vec3 landCol = mix(forest, plains, smoothstep(0.35, 0.72, moisture));
    landCol = mix(landCol, desert, arid * 0.85);
    landCol = mix(landCol, mountain, smoothstep(0.45, 0.82, elev));
    landCol = mix(landCol, snow, smoothstep(0.82, 1.15, elev + absLat * 0.25));

    vec3 groundCol = mix(oceanCol, landCol, landMask);
    groundCol = mix(groundCol, snow, iceCap);

    // Animated swirling weather clouds + subtle cloud shadow on surface
    float cAng = uTime * 0.055 * uCloudSpeed;
    float cs = cos(cAng), sn = sin(cAng);
    vec3 cp = vec3(cs * p.x - sn * p.z, p.y, sn * p.x + cs * p.z);
    float swirl = fbm(cp * 3.0, 3);
    float cloudRaw = fbm(cp * 4.8 + vec3(swirl * 1.4, -swirl * 0.8, swirl * 1.1), detailOct);
    float cloudShadow = fbm((cp + vec3(0.025, 0.0, 0.025)) * 4.8 + vec3(swirl * 1.4, -swirl * 0.8, swirl * 1.1), 4);
    float cloudMask = smoothstep(0.49, 0.74, cloudRaw);
    float cShad = 1.0 - 0.35 * smoothstep(0.50, 0.76, cloudShadow);

    groundCol *= cShad;
    albedo = mix(groundCol, vec3(0.95, 0.97, 1.0), cloudMask * 0.88);

    // Ocean specular glint (suppressed under clouds & land)
    float oceanOpen = (1.0 - landMask) * (1.0 - iceCap) * (1.0 - cloudMask * 0.92);
    specStrength = 0.06 + oceanOpen * 0.85;
    roughness = mix(0.82, 0.18, oceanOpen);

    // Dynamic height & micro-bump for mountain ranges + cloud puff relief + ocean waves
    float smoothMicro = zoomLod * (ridgedFbm(p * 18.0, 3) * 0.22);
    float waveMicro = zoomLod * (1.0 - landMask) * noise3(p * 42.0 + vec3(uTime * 0.4)) * 0.02;
    height = landMask * (elev * 0.42 + smoothMicro) + cloudMask * 0.14 + waveMicro;
    bumpAmp = 1.05 + 0.85 * zoomLod;

    // Crisp pinpoint metropolitan city lights & glowing coastal networks on Earth's night side!
    float ndlRaw = dot(N, L);
    float nightMask = smoothstep(0.03, -0.18, ndlRaw);
    float metroRegion = smoothstep(0.58, 0.78, noise3(p * 12.0));
    float fineDots = pow(clamp(noise3(p * 78.0) * noise3(p * 145.0 + vec3(3.1)), 0.0, 1.0), 2.4);
    float coastBias = 0.45 + 0.85 * exp(-pow((cont - seaLevel) / 0.065, 2.0));
    float habitable = landMask * (1.0 - iceCap) * (1.0 - smoothstep(0.50, 0.78, elev)) * (1.0 - smoothstep(0.56, 0.74, absLat));
    emissive += vec3(1.85, 1.18, 0.46) * metroRegion * fineDots * coastBias * habitable * nightMask * (1.0 - cloudMask * 0.72) * (3.6 + 2.4 * zoomLod);

    rimTint = vec3(0.28, 0.62, 1.0);
    rimAmt = 1.05;
  }
  // ---------------------------------------------------------------------------
  // 4: MARS (Rust Deserts, Valles Marineris Rift, Basalt Plains, Polar Ice Caps)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 4) {
    float terrain = fbm(p * 3.6 + vec3(2.4, -0.9, 1.5), detailOct);
    float canyon = 1.0 - ridgedFbm(p * 5.2 + vec3(0.8, 3.1, -1.2), 4);
    vec3 cr = craterField(p * 9.5);
    float micro = zoomLod * (ridgedFbm(p * 32.0, 3) * 0.25 + (noise3(p * 64.0) - 0.5) * 0.12);

    float polarIce = smoothstep(0.86, 0.93, abs(p.y) + (terrain - 0.5) * 0.12);
    height = terrain * 0.45 - canyon * 0.32 + cr.x * 0.35 + micro;
    bumpAmp = 1.55 + 1.50 * zoomLod;

    vec3 darkBasalt = vec3(0.26, 0.13, 0.08);
    vec3 rustOchre  = vec3(0.68, 0.28, 0.14);
    vec3 dustySand  = vec3(0.84, 0.48, 0.28);
    albedo = mix(darkBasalt, rustOchre, smoothstep(0.28, 0.62, terrain));
    albedo = mix(albedo, dustySand, smoothstep(0.58, 0.85, terrain + cr.y * 0.25));
    albedo = mix(albedo, vec3(0.92, 0.93, 0.95), polarIce);
    rimTint = vec3(0.96, 0.52, 0.32);
    rimAmt = 0.55;
  }
  // ---------------------------------------------------------------------------
  // 5: JUPITER (Turbulent Zonal Jet Bands + Great Red Spot Vortex!)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 5) {
    float lat = p.y;
    float lon = atan(p.z, p.x);

    // Differential zonal shear turbulence
    float turb = fbm(vec3(p.x * 4.5 + uTime * 0.03, lat * 12.0, p.z * 4.5), detailOct);
    float eddy = fbm(vec3(p.x * 9.0 - turb * 1.4, lat * 18.0 + turb * 1.2, p.z * 9.0), 4);
    float fine = zoomLod * noise3(vec3(p.x * 28.0, lat * 44.0 + eddy * 2.0, p.z * 28.0)) * 0.16;

    float yWarped = lat + (turb - 0.5) * 0.11 + (eddy - 0.5) * 0.045;
    float band1 = sin(yWarped * 22.0);
    float band2 = cos(yWarped * 42.0 + turb * 3.0);

    vec3 creamZone = vec3(0.88, 0.81, 0.70);
    vec3 ochreBelt = vec3(0.68, 0.42, 0.25);
    vec3 rustBelt  = vec3(0.52, 0.26, 0.16);
    vec3 polarGray = vec3(0.36, 0.35, 0.38);

    albedo = mix(ochreBelt, creamZone, smoothstep(-0.55, 0.55, band1));
    albedo = mix(albedo, rustBelt, smoothstep(0.35, 0.85, band2) * 0.55);
    albedo = mix(albedo, polarGray, smoothstep(0.72, 0.95, abs(lat)));

    // Iconic Great Red Spot anticyclonic vortex around lat = -0.34, lon = 0.65
    float dLat = (lat + 0.34) / 0.13;
    float dLon = atan(sin(lon - 0.65), cos(lon - 0.65)) / 0.26;
    float rSpot = length(vec2(dLon, dLat));
    if (rSpot < 1.35) {
      float swAng = atan(dLat, dLon) + (1.35 - rSpot) * 3.6 - uTime * 0.12 * uCloudSpeed;
      float swirlTex = 0.5 + 0.5 * sin(swAng * 3.0 + rSpot * 8.0 + eddy * 3.0);
      float spotMask = 1.0 - smoothstep(0.65, 1.15, rSpot);
      vec3 grsCol = mix(vec3(0.72, 0.22, 0.12), vec3(0.94, 0.48, 0.30), swirlTex * 0.75);
      albedo = mix(albedo, grsCol, spotMask * 0.92);
    }

    height = eddy * 0.25 + fine;
    bumpAmp = 0.28 + 0.40 * zoomLod;
    rimTint = vec3(0.92, 0.74, 0.54);
    rimAmt = 0.42;
  }
  // ---------------------------------------------------------------------------
  // 6: SATURN (Silky Golden-Cream Bands + Polar Hexagon Haze)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 6) {
    float lat = p.y;
    float turb = fbm(vec3(p.x * 3.5, lat * 10.0, p.z * 3.5), 4);
    float fine = zoomLod * noise3(vec3(p.x * 24.0, lat * 38.0 + turb, p.z * 24.0)) * 0.12;
    float yW = lat + (turb - 0.5) * 0.045;

    float b1 = 0.5 + 0.5 * sin(yW * 26.0);
    float b2 = 0.5 + 0.5 * cos(yW * 52.0);
    vec3 paleGold = vec3(0.90, 0.82, 0.64);
    vec3 warmTan  = vec3(0.74, 0.61, 0.42);
    vec3 polarTeal = vec3(0.42, 0.48, 0.50);

    albedo = mix(warmTan, paleGold, b1 * 0.75 + b2 * 0.25);
    albedo = mix(albedo, polarTeal, smoothstep(0.78, 0.96, abs(lat)) * 0.65);
    height = turb * 0.15 + fine;
    bumpAmp = 0.15 + 0.25 * zoomLod;
    rimTint = vec3(0.94, 0.84, 0.62);
    rimAmt = 0.48;
  }
  // ---------------------------------------------------------------------------
  // 7: URANUS (Serene Turquoise-Cyan Methane Atmosphere)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 7) {
    float lat = p.y;
    float haze = fbm(vec3(p.x * 3.0, lat * 8.0, p.z * 3.0), 4);
    float band = 0.5 + 0.5 * sin(lat * 14.0 + haze * 1.2);
    vec3 paleCyan = vec3(0.56, 0.87, 0.92);
    vec3 aquaDeep = vec3(0.36, 0.74, 0.82);
    albedo = mix(aquaDeep, paleCyan, band * 0.65 + 0.25);
    albedo = mix(albedo, vec3(0.78, 0.94, 0.98), smoothstep(0.65, 0.95, abs(lat)) * 0.45);
    rimTint = vec3(0.52, 0.90, 0.98);
    rimAmt = 0.72;
  }
  // ---------------------------------------------------------------------------
  // 8: NEPTUNE (Deep Cobalt-Sapphire Methane + Supersonic Cirrus + Great Dark Spot)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 8) {
    float lat = p.y;
    float lon = atan(p.z, p.x);
    float turb = fbm(vec3(p.x * 4.5 + uTime * 0.04, lat * 12.0, p.z * 4.5), detailOct);
    float band = 0.5 + 0.5 * sin((lat + (turb - 0.5) * 0.08) * 18.0);

    vec3 deepBlue = vec3(0.08, 0.20, 0.66);
    vec3 cobalt   = vec3(0.16, 0.38, 0.88);
    albedo = mix(deepBlue, cobalt, band * 0.8 + turb * 0.2);

    // High-altitude supersonic white methane cirrus streaks
    float cirrus = smoothstep(0.68, 0.84, fbm(vec3(p.x * 3.2, lat * 24.0, p.z * 3.2) + vec3(turb * 1.5), 4));
    albedo = mix(albedo, vec3(0.84, 0.93, 1.0), cirrus * 0.72);

    // Great Dark Spot
    float dLat = (lat + 0.24) / 0.14;
    float dLon = atan(sin(lon - 1.2), cos(lon - 1.2)) / 0.24;
    float rSpot = length(vec2(dLon, dLat));
    albedo = mix(albedo, vec3(0.04, 0.09, 0.36), (1.0 - smoothstep(0.55, 1.05, rSpot)) * 0.78);

    height = cirrus * 0.18 + turb * 0.12;
    bumpAmp = 0.20 + 0.35 * zoomLod;
    rimTint = vec3(0.28, 0.58, 1.0);
    rimAmt = 0.85;
  }
  // ---------------------------------------------------------------------------
  // 9: THE MOON (Dark Basalt Maria + Bright Highlands + Tycho Craters)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 9) {
    float maria = fbm(p * 2.5 + vec3(0.8, 1.4, -0.9), detailOct);
    vec3 c1 = craterField(p * 6.5);
    vec3 c2 = craterField(p * 16.0 + vec3(4.2));
    float micro = zoomLod * (craterField(p * 38.0).x * 0.4 + (noise3(p * 72.0) - 0.5) * 0.2);

    height = maria * 0.3 + c1.x * 0.6 + c2.x * 0.35 + micro;
    bumpAmp = 1.7 + 1.5 * zoomLod;

    vec3 darkSea = vec3(0.18, 0.19, 0.21);
    vec3 highland = vec3(0.58, 0.57, 0.55);
    albedo = mix(darkSea, highland, smoothstep(0.42, 0.62, maria));
    albedo += vec3(0.22) * clamp(c1.y * 0.6 + c2.y * 0.35, 0.0, 0.7);
    roughness = 0.96;
  }
  // ---------------------------------------------------------------------------
  // 10: IO (Sulfur Volcanoes & Glowing Molten Lava Calderas!)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 10) {
    float n = fbm(p * 5.0, detailOct);
    vec3 cald = craterField(p * 8.0);
    height = n * 0.3 + cald.x * 0.45;
    bumpAmp = 1.2 + 1.2 * zoomLod;

    vec3 sulfur = vec3(0.88, 0.78, 0.22);
    vec3 orange = vec3(0.82, 0.42, 0.12);
    vec3 frost  = vec3(0.92, 0.90, 0.78);
    albedo = mix(orange, sulfur, smoothstep(0.32, 0.68, n));
    albedo = mix(albedo, frost, smoothstep(0.72, 0.88, n));
    // Glowing lava pits inside volcanic calderas!
    float lava = smoothstep(0.18, 0.04, cald.z);
    albedo = mix(albedo, vec3(0.08, 0.04, 0.03), smoothstep(0.26, 0.14, cald.z));
    emissive += vec3(2.4, 0.58, 0.08) * lava * (1.2 + 0.6 * sin(uTime * 2.5 + n * 10.0));
  }
  // ---------------------------------------------------------------------------
  // 11: EUROPA (Gleaming Icy Crust + Reddish-Brown Lineae Cracks)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 11) {
    float ice = fbm(p * 4.5, detailOct);
    float crack1 = pow(ridgedFbm(p * 6.5 + vec3(1.2), 4), 3.4);
    float crack2 = pow(ridgedFbm(p * 14.0 + vec3(-2.7), 3), 4.0);
    float lineae = clamp(crack1 * 1.4 + crack2 * (0.6 + 0.8 * zoomLod), 0.0, 1.0);

    height = ice * 0.15 - lineae * 0.35;
    bumpAmp = 1.1 + 1.2 * zoomLod;

    albedo = mix(vec3(0.82, 0.86, 0.90), vec3(0.54, 0.31, 0.21), smoothstep(0.28, 0.72, lineae));
    specStrength = 0.42 * (1.0 - lineae * 0.7);
    roughness = 0.36;
  }
  // ---------------------------------------------------------------------------
  // 12 & 13: GANYMEDE & CALLISTO (Grooved / Cratered Icy Worlds)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 12 || uSurfaceId == 13) {
    float n = fbm(p * 3.8, detailOct);
    vec3 cr = craterField(p * (uSurfaceId == 13 ? 13.0 : 8.5));
    float groove = ridgedFbm(p * 10.0, 3);
    height = n * 0.3 + cr.x * 0.55 + groove * 0.2;
    bumpAmp = 1.4 + 1.2 * zoomLod;

    vec3 darkCol = uSurfaceId == 13 ? vec3(0.16, 0.15, 0.14) : vec3(0.28, 0.26, 0.24);
    vec3 lightCol = uSurfaceId == 13 ? vec3(0.46, 0.44, 0.42) : vec3(0.66, 0.64, 0.60);
    albedo = mix(darkCol, lightCol, smoothstep(0.38, 0.66, n));
    albedo += vec3(0.35) * cr.y * (uSurfaceId == 13 ? 0.85 : 0.45);
  }
  // ---------------------------------------------------------------------------
  // 14: TITAN (Golden-Orange Nitrogen-Methane Organic Haze)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 14) {
    float haze = fbm(p * 3.8 + vec3(uTime * 0.03, 0.0, 0.0), 4);
    float band = 0.5 + 0.5 * sin(p.y * 8.0 + haze * 1.5);
    albedo = mix(vec3(0.76, 0.48, 0.16), vec3(0.94, 0.70, 0.30), band * 0.6 + haze * 0.4);
    rimTint = vec3(1.0, 0.68, 0.24);
    rimAmt = 1.15;
  }
  // ---------------------------------------------------------------------------
  // 15: ENCELADUS (Pure Snow-White Ice + Cyan South-Pole Tiger Stripes)
  // ---------------------------------------------------------------------------
  else if (uSurfaceId == 15) {
    float ice = fbm(p * 5.0, detailOct);
    float stripes = pow(ridgedFbm(p * 12.0, 3), 3.0) * smoothstep(-0.45, -0.82, p.y);
    height = ice * 0.2 - stripes * 0.3;
    bumpAmp = 1.0 + 1.0 * zoomLod;

    albedo = mix(vec3(0.86, 0.91, 0.96), vec3(0.35, 0.74, 0.98), stripes * 0.85);
    emissive += vec3(0.22, 0.68, 1.0) * stripes * 0.25;
    specStrength = 0.5;
    roughness = 0.30;
  }
  // ---------------------------------------------------------------------------
  // 16: TRITON (Pinkish Nitrogen Ice + Cantaloupe Terrain)
  // ---------------------------------------------------------------------------
  else {
    float n = fbm(p * 5.0, detailOct);
    float dimple = craterField(p * 15.0).x;
    height = n * 0.25 + dimple * 0.35;
    bumpAmp = 1.1 + 1.0 * zoomLod;
    albedo = mix(vec3(0.58, 0.48, 0.50), vec3(0.86, 0.78, 0.76), smoothstep(0.35, 0.72, n));
    rimTint = vec3(0.75, 0.84, 0.98);
    rimAmt = 0.28;
  }

  // Apply seamless zoom-adaptive surface bump normal perturbation (smoothly damped into night side)
  float smoothNdl = dot(N, L);
  float litBumpMask = smoothstep(-0.14, 0.22, smoothNdl);
  vec3 bumpN = (bumpAmp > 0.001 && litBumpMask > 0.001)
    ? perturbNormal(N, height, bumpAmp * 0.072 * litBumpMask)
    : N;

  // Physically motivated direct sunlight + soft wrap terminator + specular + Fresnel atmosphere
  float ndl = max(dot(bumpN, L), 0.0);
  // Subtle bounce / starlight ambient so shadowed hemisphere retains faint silhouette
  vec3 ambient = albedo * vec3(0.018, 0.024, 0.038);

  vec3 sunLight = vec3(1.95, 1.88, 1.76) * shadow;
  vec3 diffuse = albedo * sunLight * ndl;

  // Blinn-Phong specular highlight (oceans, ice)
  vec3 H = normalize(L + V);
  float shininess = mix(12.0, 96.0, 1.0 - roughness);
  float spec = pow(max(dot(bumpN, H), 0.0), shininess) * specStrength * smoothstep(0.0, 0.15, smoothNdl);
  vec3 specular = sunLight * spec;

  // Atmospheric Rayleigh Fresnel rim + golden sunset terminator scatter
  vec3 atmos = vec3(0.0);
  if (rimAmt > 0.01) {
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    float daySide = smoothstep(-0.28, 0.42, smoothNdl);
    float terminator = exp(-pow((smoothNdl + 0.02) / 0.18, 2.0));
    vec3 sunsetTint = (uSurfaceId == 3) ? vec3(1.0, 0.38, 0.12) * terminator * 0.55 : vec3(0.0);
    atmos = (rimTint * daySide + sunsetTint) * fresnel * rimAmt * uAtmosphereGlow * (0.65 + 0.55 * shadow);
  }

  vec3 col = ambient + diffuse + specular + atmos + emissive;
  fragColor = vec4(col, 1.0);
}
`;

// =============================================================================
// 4. Outer Atmospheric Scattering Halo Shell (Back-Face Rendered)
// =============================================================================
export const ATMOS_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vWorldNorm;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = normalize(uNormalMat * aNorm);
  gl_Position = uViewProj * wp;
}
`;

export const ATMOS_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
out vec4 fragColor;

uniform vec3 uSunRelPos;
uniform vec3 uCamRelPos;
uniform vec3 uAtmosColor;
uniform float uAtmosStrength;

void main() {
  // Back-face rendered outer halo shell: N points outward, V points toward camera
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamRelPos - vWorldPos);
  vec3 L = normalize(uSunRelPos - vWorldPos);

  float rim = clamp(1.0 - abs(dot(N, V)), 0.0, 1.0);
  float glow = pow(rim, 3.6);
  float sunWrap = smoothstep(-0.35, 0.55, dot(N, L));

  vec3 col = uAtmosColor * glow * sunWrap * uAtmosStrength * 1.45;
  fragColor = vec4(col, 1.0);
}
`;

// =============================================================================
// 5. Multi-Band Translucent Planetary Ring Shader (Saturn & Uranus + Real Planet Shadow!)
// =============================================================================
export const RING_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec2 vUv;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vUv = aUv;
  gl_Position = uViewProj * wp;
}
`;

export const RING_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec2 vUv;
out vec4 fragColor;

uniform int uRingType; // 0 = Saturn, 1 = Uranus
uniform vec3 uSunRelPos;
uniform vec3 uCamRelPos;
uniform vec3 uBodyRelPos;
uniform float uBodyRadius;

void main() {
  float u = vUv.x; // 0 = inner edge, 1 = outer edge
  if (u <= 0.005 || u >= 0.995) discard;

  vec3 col;
  float alpha;

  if (uRingType == 0) {
    // Saturn: C Ring (crepe) -> B Ring (dense bright) -> Cassini Division -> A Ring -> Encke Gap -> F Ring
    float fine1 = 0.82 + 0.18 * sin(u * 145.0) * cos(u * 61.0);
    float fine2 = 0.88 + 0.12 * sin(u * 420.0);

    float cRing = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.19, 0.22, u)) * 0.28;
    float bRing = smoothstep(0.20, 0.24, u) * (1.0 - smoothstep(0.55, 0.575, u)) * 0.88;
    float aRing = smoothstep(0.645, 0.67, u) * (1.0 - smoothstep(0.93, 0.96, u)) * 0.62;
    float enckeGap = 1.0 - 0.88 * exp(-pow((u - 0.86) / 0.008, 2.0));
    float fRing = exp(-pow((u - 0.982) / 0.004, 2.0)) * 0.42;

    alpha = clamp((cRing + bRing + aRing * enckeGap + fRing) * fine1 * fine2, 0.0, 0.92);
    if (alpha < 0.01) discard;

    vec3 cCol = vec3(0.42, 0.38, 0.34);
    vec3 bCol = vec3(0.94, 0.86, 0.70);
    vec3 aCol = vec3(0.78, 0.73, 0.64);
    col = mix(cCol, bCol, smoothstep(0.18, 0.28, u));
    col = mix(col, aCol, smoothstep(0.60, 0.70, u));
    col *= (0.86 + 0.16 * sin(u * 230.0));
  } else {
    // Uranus: delicate narrow icy epsilon/delta/gamma ringlets
    float r1 = exp(-pow((u - 0.22) / 0.025, 2.0)) * 0.28;
    float r2 = exp(-pow((u - 0.52) / 0.020, 2.0)) * 0.22;
    float r3 = exp(-pow((u - 0.85) / 0.040, 2.0)) * 0.45;
    alpha = clamp(r1 + r2 + r3, 0.0, 0.55);
    if (alpha < 0.01) discard;
    col = vec3(0.62, 0.82, 0.90);
  }

  // Analytic shadow cast by the planet sphere onto its own rings!
  vec3 L = normalize(uSunRelPos - vWorldPos);
  vec3 oc = vWorldPos - uBodyRelPos;
  float b = dot(oc, L);
  float planetShadow = 1.0;
  if (b < 0.0) {
    float perpDist = sqrt(max(dot(oc, oc) - b * b, 0.0));
    planetShadow = smoothstep(uBodyRadius * 0.97, uBodyRadius * 1.04, perpDist);
  }

  // Forward/backscattering ice crystal sparkle
  vec3 V = normalize(uCamRelPos - vWorldPos);
  float phase = 0.85 + 0.35 * pow(max(dot(-V, L), 0.0), 4.0);

  vec3 lit = col * (0.04 + 1.65 * planetShadow * phase);
  fragColor = vec4(lit, alpha);
}
`;

// =============================================================================
// 6. Instanced 3D Rocky Asteroid Belt & Kuiper Belt Shader
// =============================================================================
export const ASTEROID_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec4 aOrbit; // (radius, initialAngle, speed, yOffset)
layout(location = 3) in vec4 aStyle; // (scale, spinSpeed, tint, isKuiper)

uniform mat4 uViewProj;
uniform vec3 uCamOrigin;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out float vTint;
out float vIsKuiper;

void main() {
  float ang = aOrbit.y + uTime * aOrbit.z;
  vec3 center = vec3(cos(ang) * aOrbit.x, aOrbit.w, sin(ang) * aOrbit.x);

  // Individual asteroid 3D tumble rotation
  float t = uTime * aStyle.y + aOrbit.y * 5.0;
  float c1 = cos(t), s1 = sin(t);
  float c2 = cos(t * 0.7), s2 = sin(t * 0.7);
  mat3 rot = mat3(
     c1, -s1 * c2,  s1 * s2,
     s1,  c1 * c2, -c1 * s2,
    0.0,       s2,       c2
  );

  vec3 localP = rot * (aPos * aStyle.x);
  vec3 localN = normalize(rot * aNorm);

  vec3 relPos = (center + localP) - uCamOrigin;
  vWorldPos = relPos;
  vWorldNorm = localN;
  vTint = aStyle.z;
  vIsKuiper = aStyle.w;

  gl_Position = uViewProj * vec4(relPos, 1.0);
}
`;

export const ASTEROID_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in float vTint;
in float vIsKuiper;

out vec4 fragColor;

uniform vec3 uSunRelPos;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 L = normalize(uSunRelPos - vWorldPos);
  float ndl = max(dot(N, L), 0.0);

  vec3 rock = mix(vec3(0.24, 0.22, 0.21), vec3(0.56, 0.50, 0.44), vTint);
  vec3 icy  = vec3(0.56, 0.64, 0.74);
  vec3 base = mix(rock, icy, vIsKuiper * 0.75);

  vec3 col = base * (0.04 + 1.55 * ndl);
  fragColor = vec4(col, 1.0);
}
`;

// =============================================================================
// 7. Anti-Aliased Orbit Trajectory Line Shader
// =============================================================================
export const ORBIT_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uModel;
uniform mat4 uViewProj;

void main() {
  gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
}
`;

export const ORBIT_FRAG = `#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec3 uColor;
uniform float uAlpha;

void main() {
  fragColor = vec4(uColor, uAlpha);
}
`;
