// WebGL2 GLSL 300 es Shaders for the Real-Sky 3D Constellations Planetarium:
// - Deep Night Sky & Accurate Celestial Milky Way Band
// - 3D Morphable Constellation Stars (Earth Celestial Sphere <-> True Light-Year 3D Depth!)
// - Golden/Sapphire Constellation Stick-Figure Lines & Equatorial Celestial Grid

export const PLANETARIUM_SKY_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform mat3 uCamBasis;
uniform float uTanHalfFov;
uniform float uMilkyWayGlow;
uniform float uShowGrid;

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

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i+vec3(0,0,0)), hash13(i+vec3(1,0,0)), f.x),
        mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x),
        mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = p * 2.06 + vec3(9.3, 5.1, 3.7);
    a *= 0.5;
  }
  return v;
}

vec3 bgStars(vec3 dir, float scale, float density, float lum) {
  vec3 a = abs(dir);
  vec2 uv;
  float fid;
  if (a.x >= a.y && a.x >= a.z) { uv = dir.yz / a.x; fid = dir.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.x && a.y >= a.z) { uv = dir.xz / a.y; fid = dir.y > 0.0 ? 2.0 : 3.0; }
  else { uv = dir.xy / a.z; fid = dir.z > 0.0 ? 4.0 : 5.0; }

  vec2 grid = uv * scale;
  vec2 cell = floor(grid);
  vec2 f = fract(grid);
  vec2 seed = cell + vec2(fid * 137.0, fid * 293.0);
  vec3 r = hash32(seed);
  if (r.z > density) return vec3(0.0);

  vec2 c = 0.18 + 0.64 * r.xy;
  float d = length(f - c);
  float mag = pow(hash12(seed + 19.3), 4.2);
  float rad = mix(0.024, 0.078, mag);
  float g = exp(-(d * d) / max(rad * rad * 0.25, 1e-5));
  vec3 tint = mix(vec3(1.0, 0.72, 0.46), vec3(0.68, 0.84, 1.0), hash12(seed + 71.1));
  return tint * g * (0.12 + 2.4 * mag) * lum;
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec3 dir = normalize(
    uCamBasis[2] +
    uCamBasis[0] * (ndc.x * aspect * uTanHalfFov) +
    uCamBasis[1] * (ndc.y * uTanHalfFov)
  );

  vec3 col = vec3(0.004, 0.007, 0.015);

  // Authentic J2000 Galactic Plane orientation!
  // North Galactic Pole in J2000: RA = 12h 51m (192.86 deg), Dec = +27.13 deg
  // Galactic Center (Sagittarius A*): RA = 17h 45m, Dec = -29.0 deg
  vec3 ngp = normalize(vec3(-0.8676, 0.4560, 0.1981));
  vec3 gcDir = normalize(vec3(-0.0549, -0.4848, 0.8729));
  float galLat = dot(dir, ngp);

  if (uMilkyWayGlow > 0.01) {
    float band = exp(-abs(galLat) * 5.8);
    float coreFocus = pow(max(dot(dir, gcDir), 0.0), 3.2);
    float n1 = fbm(dir * 3.2 + vec3(1.4, -0.5, 2.2));
    float n2 = fbm(dir * 8.4 + vec3(-2.3, 1.8, 0.6));
    float dustRift = smoothstep(0.36, 0.68, n2) * exp(-abs(galLat) * 14.0);

    vec3 mwBlue = vec3(0.08, 0.15, 0.32);
    vec3 mwCore = vec3(0.55, 0.38, 0.22) * (0.28 + 1.45 * coreFocus);
    vec3 mw = mix(mwBlue, mwCore, clamp(n1 * 0.65 + coreFocus * 0.75, 0.0, 1.0)) * band * (0.38 + 0.92 * n1);
    mw *= (1.0 - 0.74 * dustRift);
    col += mw * uMilkyWayGlow * 0.56;
  }

  // Background deep starfield
  float mwBoost = 1.0 + 0.85 * exp(-abs(galLat) * 4.8);
  col += bgStars(dir, 42.0, 0.06, 0.95);
  col += bgStars(dir, 92.0, 0.11 * mwBoost, 0.62);
  col += bgStars(dir, 175.0, 0.16 * mwBoost, 0.30);

  // Delicate 1-pixel anti-aliased Celestial Equatorial Grid + Ecliptic (below bloom threshold, never looks like a cylinder!)
  if (uShowGrid > 0.5) {
    float dec = asin(clamp(dir.y, -1.0, 1.0)); // -PI/2 .. +PI/2
    float ra = atan(-dir.z, dir.x);           // -PI .. +PI

    // 15-degree Declination parallels using screen-space fwidth for true 1px hairline width
    float decUnits = dec * (12.0 / 3.14159265);
    float decDist = abs(fract(decUnits + 0.5) - 0.5) / max(fwidth(decUnits), 0.0005);
    float decLine = 1.0 - smoothstep(0.6, 1.5, decDist);

    // 1-hour Right Ascension meridians (fade smoothly near poles)
    float raUnits = ra * (12.0 / 3.14159265);
    float raDist = abs(fract(raUnits + 0.5) - 0.5) / max(fwidth(raUnits), 0.0005);
    float raLine = (1.0 - smoothstep(0.6, 1.5, raDist)) * smoothstep(1.48, 1.25, abs(dec));

    // Celestial Equator (1.2px soft blue) & Ecliptic (1.2px warm gold)
    float eqDist = abs(dec) / max(fwidth(dec), 0.0003);
    float eqLine = 1.0 - smoothstep(0.7, 1.8, eqDist);

    vec3 eclPole = normalize(vec3(0.0, 0.9175, -0.3978));
    float eclDot = dot(dir, eclPole);
    float eclDist = abs(eclDot) / max(fwidth(eclDot), 0.0003);
    float eclLine = 1.0 - smoothstep(0.7, 1.8, eclDist);

    col += vec3(0.10, 0.19, 0.34) * max(decLine, raLine) * 0.16;
    col += vec3(0.16, 0.38, 0.65) * eqLine * 0.24;
    col += vec3(0.58, 0.42, 0.16) * eclLine * 0.24;
  }

  fragColor = vec4(col, 1.0);
}
`;

// =============================================================================
// 2. Constellation Bright Stars Shader (Morphs smoothly between Sky Dome & True 3D Light-Year Depth!)
// =============================================================================
export const CONST_STAR_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aDir;   // Unit J2000 sky direction
layout(location = 1) in vec4 aInfo;  // (mag, temp01, logDistLy, constIndex)

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uStarDepth;      // 0 = flat celestial sphere (R=100), 1 = true 3D light-year distance!
uniform float uSelectedIdx;    // Highlighted constellation index
uniform float uViewportHeight;

out vec3 vColor;
out float vHighlight;

vec3 spectralColor(float t) {
  vec3 cM = vec3(1.15, 0.44, 0.22); // Antares / Betelgeuse orange-red
  vec3 cG = vec3(1.08, 0.88, 0.62); // Polaris / Sun gold-white
  vec3 cA = vec3(0.98, 0.99, 1.12); // Sirius / Vega pure brilliant white
  vec3 cO = vec3(0.56, 0.80, 1.42); // Rigel / Mintaka sapphire blue
  if (t < 0.35) return mix(cM, cG, t / 0.35);
  if (t < 0.68) return mix(cG, cA, (t - 0.35) / 0.33);
  return mix(cA, cO, (t - 0.68) / 0.32);
}

void main() {
  float mag = aInfo.x;
  float temp = aInfo.y;
  float normDist = aInfo.z; // mapped real light-year radius (18 .. 175)
  float cIdx = aInfo.w;

  float r = mix(100.0, normDist, uStarDepth);
  vec3 worldPos = aDir * r;

  gl_Position = uViewProj * vec4(worldPos, 1.0);

  bool isSel = abs(cIdx - uSelectedIdx) < 0.25;
  vHighlight = isSel ? 1.0 : 0.0;

  // Magnitude -> visual size & luminance (Sirius -1.46 blazes brightest!)
  float magFactor = clamp((4.8 - mag) / 5.5, 0.28, 1.35);
  float dist = max(length(worldPos - uCamPos), 8.0);
  float scale = (magFactor * (isSel ? 1.38 : 1.05) * uViewportHeight * 1.15) / max(dist, 30.0);
  gl_PointSize = clamp(scale, 4.5, 32.0);

  vec3 baseCol = spectralColor(temp);
  vColor = baseCol * (0.75 + 1.55 * magFactor) * (isSel ? 1.45 : 0.92);
}
`;

export const CONST_STAR_FRAG = `#version 300 es
precision highp float;

in vec3 vColor;
in float vHighlight;
out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 >= 1.0) discard;
  float r = sqrt(r2);

  float core = exp(-r2 * 20.0) * 1.55;
  float halo = exp(-r * 4.0) * 0.42;
  float spike = (exp(-abs(uv.x) * 16.0) * exp(-abs(uv.y) * 2.5)
               + exp(-abs(uv.y) * 16.0) * exp(-abs(uv.x) * 2.5)) * (0.28 + 0.24 * vHighlight);
  float intensity = (core + halo + spike) * smoothstep(1.0, 0.72, r);
  fragColor = vec4(vColor * intensity, 1.0);
}
`;

// =============================================================================
// 3. Constellation Stick-Figure Lines Shader (Morphs cleanly with 3D Depth too!)
// =============================================================================
export const CONST_LINE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aDir;
layout(location = 1) in vec2 aMeta; // (normDist, constIndex)

uniform mat4 uViewProj;
uniform float uStarDepth;
uniform float uSelectedIdx;

out float vSelected;

void main() {
  float r = mix(100.0, aMeta.x, uStarDepth);
  gl_Position = uViewProj * vec4(aDir * r, 1.0);
  vSelected = abs(aMeta.y - uSelectedIdx) < 0.25 ? 1.0 : 0.0;
}
`;

export const CONST_LINE_FRAG = `#version 300 es
precision highp float;

in float vSelected;
out vec4 fragColor;

uniform float uLineBrightness;

void main() {
  if (uLineBrightness <= 0.01) discard;
  // Selected constellation glows luminous warm gold; others glow crisp celestial azure!
  vec3 col = vSelected > 0.5 ? vec3(1.15, 0.88, 0.42) : vec3(0.32, 0.58, 0.98);
  float alpha = (vSelected > 0.5 ? 0.82 : 0.34) * uLineBrightness;
  fragColor = vec4(col * alpha, alpha);
}
`;
