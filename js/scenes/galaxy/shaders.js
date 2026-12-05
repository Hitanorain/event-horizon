// Cinematic WebGL2 GLSL 300 es Shaders for the 3D Milky Way Galaxy Simulation
// - Extragalactic Deep-Space Skybox
// - Volumetric Glowing Gas/H-II Nebulae & Dark Absorbing Interstellar Dust Lanes
// - 115,000+ GPU-Animated HDR Stars (Density-Wave Pattern Rotation + Live Bar/Twist Morphing)
// - Galactic Core Radiance & Solar System Location Reticle

const GALAXY_KINEMATICS_GLSL = `
// Compute live 3D world position for any galactic star or cloud particle
// Supports real-time GPU morphing of spiral arm pitch (uArmTwist), central bar (uBarStrength),
// and coherent density-wave pattern rotation (uTime) without ever over-winding!
vec3 computeGalacticPos(vec4 polar, vec4 extra, float kind, float uTime, float uArmTwist, float uBarStrength) {
  float r = polar.x;
  float origAngle = polar.y;
  float y = polar.z;
  float omega = polar.w;

  float armBase = extra.x;
  float offX = extra.y;
  float offZ = extra.z;

  // Coherent grand-design galactic pattern rotation
  float patternRot = uTime * 0.065;

  if (kind > 2.5) {
    // Halo globular clusters & Magellanic Clouds (slow outer halo orbit)
    float hRot = uTime * 0.012;
    float c = cos(hRot), s = sin(hRot);
    return vec3(offX * c - offZ * s, y, offX * s + offZ * c);
  }

  if (kind > 0.5 && kind < 1.5) {
    // Central Galactic Bulge & Bar
    if (abs(offX) > 0.0001 || abs(offZ) > 0.0001) {
      // Bar star: morph aspect ratio dynamically with uBarStrength (0 = round bulge, 1 = Milky Way bar)
      float barAngle = 0.42 + patternRot;
      float along = offX * mix(0.58, 1.0, uBarStrength);
      float across = offZ * mix(1.45, 0.92, clamp(uBarStrength, 0.0, 1.3));
      float ca = cos(barAngle), sa = sin(barAngle);
      return vec3(along * ca - across * sa, y, along * sa + across * ca);
    } else {
      // Inner bulge star with faster nuclear orbit
      float ang = origAngle + patternRot + uTime * min(omega, 0.25) * 0.45;
      return vec3(cos(ang) * r, y, sin(ang) * r);
    }
  }

  // Spiral Arm & Disk stars/clouds: exact logarithmic spiral morphing with uArmTwist
  float twistedAng = armBase + log(1.0 + r * 0.24) * 2.55 * uArmTwist + patternRot;
  return vec3(cos(twistedAng) * r, y, sin(twistedAng) * r);
}
`;

// =============================================================================
// 1. Deep Extragalactic Space Background (Subtle distant galaxies & faint void)
// =============================================================================
export const GALAXY_BG_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform mat3 uCamBasis;
uniform float uTanHalfFov;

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

vec3 distantField(vec3 dir, float scale, float density, float lum) {
  vec3 a = abs(dir);
  vec2 uv;
  float fid;
  if (a.x >= a.y && a.x >= a.z) { uv = dir.yz / a.x; fid = dir.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.x && a.y >= a.z) { uv = dir.xz / a.y; fid = dir.y > 0.0 ? 2.0 : 3.0; }
  else { uv = dir.xy / a.z; fid = dir.z > 0.0 ? 4.0 : 5.0; }

  vec2 grid = uv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid);
  vec2 seed = cell + vec2(fid * 149.0, fid * 311.0);
  vec3 r = hash32(seed);
  if (r.z > density) return vec3(0.0);

  vec2 c = 0.2 + 0.6 * r.xy;
  float d = length(f - c);
  float mag = pow(hash12(seed + 23.1), 3.8);
  float rad = mix(0.025, 0.075, mag);
  float g = exp(-(d * d) / max(rad * rad * 0.28, 1e-5));
  vec3 tint = mix(vec3(1.0, 0.78, 0.56), vec3(0.68, 0.84, 1.0), hash12(seed + 71.7));
  return tint * g * (0.08 + 1.1 * mag) * lum;
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec3 dir = normalize(
    uCamBasis[2] +
    uCamBasis[0] * (ndc.x * aspect * uTanHalfFov) +
    uCamBasis[1] * (ndc.y * uTanHalfFov)
  );

  // Ultra-deep extragalactic cosmic void with very subtle deep-field galaxies
  vec3 col = vec3(0.0025, 0.0035, 0.007);
  col += distantField(dir, 46.0, 0.05, 0.45);
  col += distantField(dir, 110.0, 0.08, 0.22);

  fragColor = vec4(col, 1.0);
}
`;

// =============================================================================
// 2. Volumetric Gas/H-II Nebula & Dark Interstellar Dust Billboards
// =============================================================================
export const CLOUD_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aPolar; // (r, angle, y, omega)
layout(location = 2) in vec4 aMeta;  // (size, opacity, tintType, seed)
layout(location = 3) in vec4 aExtra; // (armBase, offX, offZ, kind)

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;
uniform float uArmTwist;
uniform float uBarStrength;
uniform float uShowHalo;

out vec2 vUv;
out float vOpacity;
out float vTintType;
out float vSeed;

${GALAXY_KINEMATICS_GLSL}

void main() {
  float kind = aExtra.w;
  if (kind > 2.5 && uShowHalo < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec3 center = computeGalacticPos(aPolar, aExtra, kind, uTime, uArmTwist, uBarStrength);
  float size = aMeta.x;
  float seed = aMeta.w;

  // Rotate billboard quad uniquely per cloud so no two nebulae look identical
  float rot = seed * 6.28318 + uTime * 0.015;
  float c = cos(rot), s = sin(rot);
  vec2 rq = vec2(aQuad.x * c - aQuad.y * s, aQuad.x * s + aQuad.y * c);

  vec3 worldPos = center + (uCamRight * rq.x + uCamUp * rq.y) * size;

  // Gently fade clouds if camera flies directly inside them to avoid overdraw & screen popping
  float camDist = length(center - uCamPos);
  float nearFade = smoothstep(size * 0.65, size * 2.2, camDist);

  vUv = aQuad;
  vOpacity = aMeta.y * nearFade;
  vTintType = aMeta.z;
  vSeed = seed;

  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

export const CLOUD_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
in float vOpacity;
in float vTintType;
in float vSeed;

out vec4 fragColor;

uniform int uMode; // 0 = additive luminous gas/H-II nebula, 1 = dark absorbing dust lane
uniform float uStrength;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * noise2(p);
    p = rot * p * 2.08 + vec2(3.7, 1.9);
    a *= 0.5;
  }
  return v;
}

void main() {
  float r2 = dot(vUv, vUv);
  if (r2 >= 1.0 || vOpacity <= 0.001 || uStrength <= 0.001) discard;

  // Wispy organic interstellar cloud density
  float wisp = fbm2(vUv * 2.6 + vec2(vSeed * 1.37, vSeed * 0.73));
  float radial = exp(-r2 * 3.4) * smoothstep(1.0, 0.35, sqrt(r2));
  float shape = radial * (0.45 + 0.95 * smoothstep(0.22, 0.84, wisp));

  if (uMode == 1) {
    // Dark absorbing interstellar dust lane (carves dramatic dark silhouettes across bright gas/core!)
    float alpha = clamp(shape * vOpacity * uStrength * 1.45, 0.0, 0.88);
    if (alpha < 0.005) discard;
    vec3 dustCol = mix(vec3(0.014, 0.009, 0.007), vec3(0.032, 0.018, 0.011), vTintType);
    fragColor = vec4(dustCol, alpha);
  } else {
    // Additive luminous galactic gas: 0 = golden bulge, 1 = sapphire spiral arm gas, 2 = rose-pink H-II nebula
    vec3 col;
    if (vTintType < 0.5) {
      col = vec3(1.15, 0.76, 0.38);
    } else if (vTintType < 1.5) {
      col = vec3(0.24, 0.46, 0.98);
    } else {
      col = vec3(1.25, 0.32, 0.58);
    }
    vec3 emit = col * shape * vOpacity * uStrength * 0.78;
    fragColor = vec4(emit, 1.0);
  }
}
`;

// =============================================================================
// 3. 115,000+ GPU-Animated HDR Starfield Particles
// =============================================================================
export const STAR_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aPolar; // (r, angle, y, omega)
layout(location = 1) in vec4 aStyle; // (size, lum, temp01, kind)
layout(location = 2) in vec4 aExtra; // (armBase, offX, offZ, seed)

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uArmTwist;
uniform float uBarStrength;
uniform float uShowHalo;
uniform float uStarSize;
uniform float uNebulaBrightness;
uniform float uViewportHeight;

out vec3 vColor;
out float vKind;
out float vSparkle;

${GALAXY_KINEMATICS_GLSL}

// Physical O/B/A/F/G/K/M stellar RGB ramp from normalized temperature [0..1]
vec3 starColorFromTemp(float t) {
  vec3 cM = vec3(1.05, 0.48, 0.24); // Deep amber/red giant
  vec3 cG = vec3(1.05, 0.84, 0.56); // Warm golden sun-like
  vec3 cA = vec3(0.96, 0.98, 1.08); // Crisp white
  vec3 cO = vec3(0.52, 0.76, 1.38); // Blazing sapphire O/B supergiant

  if (t < 0.35) return mix(cM, cG, t / 0.35);
  if (t < 0.68) return mix(cG, cA, (t - 0.35) / 0.33);
  return mix(cA, cO, (t - 0.68) / 0.32);
}

void main() {
  float kind = aStyle.w;
  if (kind > 2.5 && uShowHalo < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  vec3 worldPos = computeGalacticPos(aPolar, aExtra, kind, uTime, uArmTwist, uBarStrength);
  vec4 clipPos = uViewProj * vec4(worldPos, 1.0);
  gl_Position = clipPos;

  float dist = max(length(worldPos - uCamPos), 1.5);
  float baseSize = aStyle.x * uStarSize;
  float lum = aStyle.y;
  float temp = aStyle.z;
  float seed = aExtra.w;

  // Perspective-scaled HDR point size clamped cleanly for sharp distant star dust + lush close-up stars
  float pxSize = (baseSize * uViewportHeight * 0.21) / dist;
  bool isHII = (abs(kind - 2.0) < 0.2 || kind > 3.2);
  float maxPx = isHII ? 15.0 : 10.5;
  float minPx = isHII ? 1.8 : 1.15;
  gl_PointSize = clamp(pxSize, minPx, maxPx);

  // Subtle brightness boost for close stars and H-II star-forming knots
  float distBoost = clamp(78.0 / (dist + 22.0), 0.45, 2.3);
  vec3 col;
  if (isHII) {
    col = vec3(1.28, 0.32, 0.56) * lum * 0.46 * uNebulaBrightness;
  } else {
    col = starColorFromTemp(temp) * lum * 0.54 * distBoost;
  }

  // Gentle organic shimmer for bright supergiants
  float twinkle = 0.90 + 0.14 * sin(uTime * 2.4 + seed * 40.0);
  vColor = col * twinkle;
  vKind = isHII ? 1.0 : 0.0;
  vSparkle = smoothstep(1.35, 2.8, lum);
}
`;

export const STAR_FRAG = `#version 300 es
precision highp float;

in vec3 vColor;
in float vKind;
in float vSparkle;

out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 >= 1.0) discard;

  float r = sqrt(r2);
  float intensity;

  if (vKind > 0.5) {
    // Crisp compact glowing pink H-II ionized emission nebula knot
    intensity = exp(-r2 * 6.5) * smoothstep(1.0, 0.25, r);
  } else {
    // Razor-sharp diamond pinpoint star core + minimal crisp halo + subtle 4-point diffraction spikes
    float core = exp(-r2 * 26.0);
    float halo = exp(-r * 5.2) * 0.24;
    float crossSpike = exp(-abs(uv.x) * 16.0) * exp(-abs(uv.y) * 2.8)
                     + exp(-abs(uv.y) * 16.0) * exp(-abs(uv.x) * 2.8);
    intensity = core + halo + crossSpike * 0.22 * vSparkle;
    intensity *= smoothstep(1.0, 0.72, r);
  }

  fragColor = vec4(vColor * intensity, 1.0);
}
`;

// =============================================================================
// 4. Galactic Core Radiance & Solar System Location Reticle Beacon
// =============================================================================
export const BEACON_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad;
out vec2 vUv;

uniform mat4 uViewProj;
uniform vec3 uWorldPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uSize;

void main() {
  vUv = aQuad;
  vec3 wp = uWorldPos + (uCamRight * aQuad.x + uCamUp * aQuad.y) * uSize;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

export const BEACON_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform int uBeaconType; // 0 = Sgr A* blazing galactic core glow, 1 = Solar System pulsing locator reticle
uniform float uTime;

void main() {
  float r = length(vUv);
  if (r > 1.0) discard;

  if (uBeaconType == 0) {
    // Blazing golden-white Galactic Core nuclear bulge glow
    float core = exp(-r * r * 14.0) * 1.95;
    float halo = exp(-r * 3.8) * 0.58;
    float edge = smoothstep(1.0, 0.3, r);
    vec3 col = mix(vec3(1.15, 0.68, 0.28), vec3(1.85, 1.52, 1.05), exp(-r * 5.0));
    fragColor = vec4(col * (core + halo) * edge, 1.0);
  } else {
    // Crisp cyan-gold sci-fi reticle ring pinpointing our Solar System / Milky Way!
    float pulse = 0.5 + 0.5 * sin(uTime * 3.0);
    float d1 = (r - 0.52) / 0.045;
    float ring1 = exp(-(d1 * d1));
    float f = fract(uTime * 0.45);
    float d2 = (r - (0.58 + 0.28 * f)) / 0.035;
    float ring2 = exp(-(d2 * d2)) * (1.0 - f);
    float dotC = exp(-r * r * 90.0) * 1.8;
    vec3 col = vec3(0.42, 0.82, 1.45) * (ring1 * (0.7 + 0.4 * pulse) + ring2 * 0.9) + vec3(1.6, 1.3, 0.7) * dotC;
    fragColor = vec4(col, 1.0);
  }
}
`;
