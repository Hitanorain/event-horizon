// Real-Time 3D Volumetric Raymarched Supernova Remnant & Emission Nebula Shader (WebGL2 / GLSL 300 es)
// Supports 3 distinct 3D astrophysical structures:
//   0 = Crab Nebula (M1 Supernova Remnant Filament Shell + Synchrotron Core)
//   1 = Pillars of Creation (M16 Towering 3D Dusty Molecular Columns + UV Photoevaporation Rims)
//   2 = Ring Nebula (M57 3D Ionized Barrel Shell + Central White Dwarf)

export const NEBULA_VOLUMETRIC_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;

uniform vec3 uCamPos;
uniform mat3 uCamBasis;
uniform float uTanHalfFov;

uniform int uNebulaType;     // 0 = Crab M1, 1 = Pillars M16, 2 = Ring M57
uniform int uPalette;        // 0 = Hubble SHO, 1 = Natural H-alpha/O-III, 2 = JWST Infrared
uniform float uDensity;
uniform float uTurbulence;
uniform float uIonization;
uniform float uExpansionSpeed;
uniform int uSteps;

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

float ign(vec2 fc) {
  return fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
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
  mat3 m = mat3(0.80, 0.60, 0.00, -0.60, 0.80, 0.00, 0.00, 0.00, 1.00);
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = m * p * 2.06 + vec3(7.1, 4.3, 9.2);
    a *= 0.5;
  }
  return v;
}

float ridged(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
    v += a * n * n;
    p = p * 2.12 + vec3(5.3, 8.7, 2.9);
    a *= 0.5;
  }
  return v;
}

// Spectral emission color remapping (Hubble SHO / Natural H-alpha+O-III / JWST Mid-IR)
vec3 mapPalette(vec3 colNatural) {
  if (uPalette == 0) {
    // Hubble SHO (S-II Red, H-alpha Green-Gold, O-III Electric Cyan-Blue)
    return vec3(
      colNatural.r * 0.92 + colNatural.g * 0.55,
      colNatural.g * 0.86 + colNatural.b * 0.35 + colNatural.r * 0.28,
      colNatural.b * 1.18 + colNatural.g * 0.25
    );
  } else if (uPalette == 2) {
    // JWST NIRCam / MIRI Infrared (fiery copper-amber dust + sapphire-cyan ionized starlight)
    return vec3(
      colNatural.r * 1.15 + colNatural.g * 0.72,
      colNatural.r * 0.45 + colNatural.g * 0.55 + colNatural.b * 0.42,
      colNatural.b * 1.25 + colNatural.g * 0.20
    );
  }
  return colNatural;
}

// Background crisp starfield
vec3 sampleBgStars(vec3 dir) {
  vec3 col = vec3(0.003, 0.004, 0.009);
  vec3 a = abs(dir);
  vec2 uv; float fid;
  if (a.x >= a.y && a.x >= a.z) { uv = dir.yz / a.x; fid = dir.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.x && a.y >= a.z) { uv = dir.xz / a.y; fid = dir.y > 0.0 ? 2.0 : 3.0; }
  else { uv = dir.xy / a.z; fid = dir.z > 0.0 ? 4.0 : 5.0; }

  for (int l = 0; l < 2; l++) {
    float sc = l == 0 ? 42.0 : 105.0;
    vec2 g = uv * sc;
    vec2 cell = floor(g);
    vec2 f = fract(g);
    vec2 seed = cell + vec2(fid * 137.0 + float(l) * 53.0, fid * 293.0);
    vec3 r = hash32(seed);
    if (r.z < (l == 0 ? 0.07 : 0.14)) {
      vec2 c = 0.2 + 0.6 * r.xy;
      float d = length(f - c);
      float mag = pow(hash12(seed + 19.3), 3.8);
      float rad = mix(0.025, 0.08, mag);
      float s = exp(-(d * d) / max(rad * rad * 0.25, 1e-5));
      vec3 tint = mix(vec3(1.0, 0.74, 0.50), vec3(0.68, 0.85, 1.0), hash12(seed + 61.7));
      col += tint * s * (0.15 + 2.6 * mag) * (l == 0 ? 1.0 : 0.45);
    }
  }
  return col;
}

// Evaluate 3D volumetric density, optical absorption, and linear HDR emission at point p
void sampleNebula(vec3 p, float t, out vec3 emit, out float sigma) {
  emit = vec3(0.0);
  sigma = 0.0;

  // ---------------------------------------------------------------------------
  // 0: CRAB NEBULA (M1 Supernova Remnant: Turquoise Synchrotron Core + Tangled H-alpha Filaments)
  // ---------------------------------------------------------------------------
  if (uNebulaType == 0) {
    vec3 ep = p * vec3(0.86, 1.08, 1.0);
    float r = length(ep);
    if (r > 4.6) return;

    float drift = t * 0.12 * uExpansionSpeed;
    vec3 q = ep * (1.05 + 0.28 * uTurbulence) - normalize(ep + 1e-4) * drift;
    float w = fbm(q * 1.25);
    float web = ridged(q * 2.25 + vec3(w * 1.65));
    float fine = fbm(q * 4.2 - vec3(w * 1.3));

    // Inner glowing turquoise-sapphire synchrotron pulsar wind cloud
    float coreEnv = exp(-r * r * 0.48) * smoothstep(0.32, 0.80, w);

    // Outer tangled supernova ejecta filament cage (sharp wispy shock veins)
    float shellDiff = (r - 2.65) / 1.05;
    float shellEnv = exp(-(shellDiff * shellDiff));
    float filaments = pow(clamp(web * 1.22 - 0.34, 0.0, 1.0), 2.5) * shellEnv;

    float dens = (coreEnv * 0.55 + filaments * 1.85) * uDensity;
    if (dens < 0.005) return;

    vec3 synchCol = vec3(0.08, 0.46, 0.92) * coreEnv * (0.75 + 0.5 * fine);
    vec3 hAlpha   = vec3(1.18, 0.18, 0.08) * filaments * (0.65 + 0.85 * fine);
    vec3 oIII     = vec3(0.14, 0.72, 0.48) * filaments * smoothstep(0.38, 0.76, w) * 0.65;

    emit = mapPalette((synchCol + hAlpha + oIII) * uIonization * 0.58);
    sigma = dens * 0.46;
    return;
  }

  // ---------------------------------------------------------------------------
  // 1: PILLARS OF CREATION (M16 Dark Sculpted Molecular Dust Columns + UV Photoevaporation Rims)
  // ---------------------------------------------------------------------------
  if (uNebulaType == 1) {
    if (length(p) > 5.2) return;

    float drift = t * 0.04 * uExpansionSpeed;
    vec3 nP = p * 1.0 + vec3(0.0, -drift, 0.0);
    float warp1 = fbm(nP * 1.25) * uTurbulence;
    float warp2 = fbm(nP * 2.8 + vec3(3.7, 1.9, 6.2)) * uTurbulence;
    vec3 wp = p + vec3((warp1 - 0.5) * 0.95 + (warp2 - 0.5) * 0.32, (warp2 - 0.5) * 0.45, (warp1 - 0.5) * 0.95);

    // Three sculptural 3D dusty pillars rising from a broad molecular cloud base
    float baseCloud = smoothstep(-1.1, -3.4, wp.y) * exp(-dot(wp.xz, wp.xz) * 0.10);

    vec3 c1 = vec3(-1.50 + 0.18 * wp.y, wp.y, -0.22);
    float p1 = exp(-dot(wp.xz - c1.xz, wp.xz - c1.xz) / max(0.12, 0.52 - 0.065 * wp.y)) * smoothstep(3.05, 2.35, wp.y) * smoothstep(-3.7, -2.2, wp.y);

    vec3 c2 = vec3(0.18 + 0.14 * wp.y, wp.y, 0.38);
    float p2 = exp(-dot(wp.xz - c2.xz, wp.xz - c2.xz) / max(0.10, 0.40 - 0.048 * wp.y)) * smoothstep(2.05, 1.40, wp.y) * smoothstep(-3.7, -2.2, wp.y);

    vec3 c3 = vec3(1.52 + 0.08 * wp.y, wp.y, -0.32);
    float p3 = exp(-dot(wp.xz - c3.xz, wp.xz - c3.xz) / max(0.10, 0.32 - 0.038 * wp.y)) * smoothstep(0.98, 0.42, wp.y) * smoothstep(-3.7, -2.2, wp.y);

    // High-frequency cauliflower molecular cloud erosion carving sharp ridges & dark globules!
    float billow = fbm(wp * 3.6 + vec3(0.0, -drift, 0.0)) * 0.62 + ridged(wp * 5.8) * 0.38;
    float rawShape = max(baseCloud * 0.95, max(p1, max(p2, p3)));
    float shape = clamp(rawShape * (0.58 + 0.88 * billow) - 0.10, 0.0, 1.0);

    // Dense silhouetted cold molecular dust interior (high optical absorption, very dark warm brown!)
    float pillarCore = smoothstep(0.24, 0.48, shape);
    // Razor-thin UV photoevaporation rim ONLY on the grazed cloud surface facing upper OB stars!
    float rimMask = smoothstep(0.10, 0.25, shape) * (1.0 - smoothstep(0.26, 0.42, shape)) * (0.28 + 0.72 * smoothstep(-2.0, 2.4, p.y));
    // Luminous teal/sapphire Eagle Nebula ionized curtain behind & around the dark pillars
    float bgMist = exp(-dot(p, p) * 0.075) * smoothstep(0.24, 0.78, warp1) * (1.0 - pillarCore) * 0.34;

    float dens = (pillarCore * 2.8 + rimMask * 0.65 + bgMist * 0.32) * uDensity;
    if (dens < 0.004) return;

    // Authentic Hubble M16 contrast: deep dark espresso-ochre dusty silhouettes + golden/teal backlit rims!
    vec3 dustCore = vec3(0.065, 0.030, 0.012) * pillarCore * (0.35 + 0.65 * billow);
    vec3 uvRim    = vec3(0.72, 0.42, 0.14) * rimMask * (0.65 + 0.75 * billow) * uIonization;
    vec3 tealRim  = vec3(0.06, 0.44, 0.62) * (bgMist * 0.62 + rimMask * 0.28) * uIonization;

    emit = mapPalette(dustCore + uvRim + tealRim);
    // Strong dust optical depth (sigma) creates dramatic 3D opaque dark pillar silhouettes!
    sigma = (pillarCore * 3.6 + rimMask * 0.38 + bgMist * 0.10) * uDensity;
    return;
  }

  // ---------------------------------------------------------------------------
  // 2: RING NEBULA (M57 3D Ionized Hollow Barrel Shell + Central White Dwarf)
  // ---------------------------------------------------------------------------
  vec3 rp = p;
  float rXY = length(rp.xy);
  float r3 = length(rp);
  if (r3 > 4.5) return;

  float drift = t * 0.08 * uExpansionSpeed;
  float n = fbm(rp * 1.45 * uTurbulence - normalize(rp + 1e-4) * drift);
  float fl = ridged(rp * 2.85 + vec3(n * 1.55));

  // Crisp 3D ionized hollow torus/barrel shell — thin wall so the glowing Ring silhouette is unmistakable!
  float torusDist = length(vec2(rXY - 2.38, rp.z * 0.78));
  float outerRing = exp(-torusDist * torusDist * 2.85) * (0.38 + 0.92 * fl);
  float innerCavity = exp(-rXY * rXY * 0.26) * exp(-rp.z * rp.z * 0.45) * smoothstep(2.35, 1.35, rXY) * (0.35 + 0.65 * n);

  float dens = (outerRing * 1.55 + innerCavity * 0.22) * uDensity;
  if (dens < 0.004) return;

  // Authentic M57 ionization stratification: deep sapphire-cyan O-III cavity -> emerald-gold -> crimson H-alpha outer ring!
  float radNorm = clamp((rXY - 1.55) / 1.50, 0.0, 1.0);
  vec3 cBlue  = vec3(0.06, 0.34, 0.96);
  vec3 cGreen = vec3(0.14, 0.76, 0.44);
  vec3 cRed   = vec3(1.22, 0.22, 0.07);

  vec3 ringCol = radNorm < 0.48
    ? mix(cBlue, cGreen, radNorm / 0.48)
    : mix(cGreen, cRed, (radNorm - 0.48) / 0.52);

  vec3 totalCol = ringCol * outerRing * 0.78 + vec3(0.06, 0.36, 0.82) * innerCavity * 0.20;
  emit = mapPalette(totalCol * uIonization * 0.72);
  sigma = dens * 0.42;
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec3 rd = normalize(
    uCamBasis[2] +
    uCamBasis[0] * (ndc.x * aspect * uTanHalfFov) +
    uCamBasis[1] * (ndc.y * uTanHalfFov)
  );

  // Intersect bounding sphere R = 5.4
  float R = 5.4;
  float b = dot(uCamPos, rd);
  float c = dot(uCamPos, uCamPos) - R * R;
  float disc = b * b - c;

  vec3 accum = vec3(0.0);
  float trans = 1.0;

  if (disc > 0.0) {
    float sq = sqrt(disc);
    float tNear = max(0.1, -b - sq);
    float tFar = -b + sq;

    if (tFar > tNear) {
      int steps = uSteps;
      float dt = (tFar - tNear) / float(steps);
      float jitter = ign(gl_FragCoord.xy);
      float tRay = tNear + dt * jitter;

      for (int i = 0; i < 96; i++) {
        if (i >= steps || trans < 0.015) break;
        vec3 p = uCamPos + rd * tRay;

        vec3 emit;
        float sigma;
        sampleNebula(p, uTime, emit, sigma);

        if (sigma > 0.001) {
          float alpha = 1.0 - exp(-sigma * dt);
          accum += trans * emit * dt;
          trans *= (1.0 - alpha);
        }

        tRay += dt;
      }

      // Central remnant star (Crab Pulsar / M57 White Dwarf) or OB starlight cluster above Pillars
      if (uNebulaType == 0 || uNebulaType == 2) {
        float dCenter = length(cross(uCamPos, rd));
        float starGlow = exp(-dCenter * dCenter * 220.0) * 3.2 + exp(-dCenter * 18.0) * 0.55;
        vec3 starCol = uNebulaType == 0 ? vec3(0.75, 1.15, 2.2) : vec3(1.15, 1.35, 2.0);
        accum += starCol * starGlow * (0.45 + 0.55 * trans);
      } else {
        // Hot OB stars illuminating Pillars of Creation from above!
        vec3 ob1 = vec3(-0.9, 3.3, 0.6);
        vec3 ob2 = vec3(1.2, 2.8, -0.5);
        float d1 = length(cross(uCamPos - ob1, rd));
        float d2 = length(cross(uCamPos - ob2, rd));
        float g1 = exp(-d1 * d1 * 180.0) * 2.6 + exp(-d1 * 12.0) * 0.35;
        float g2 = exp(-d2 * d2 * 220.0) * 2.2 + exp(-d2 * 14.0) * 0.30;
        accum += vec3(0.72, 0.92, 1.65) * (g1 + g2) * (0.4 + 0.6 * trans);
      }
    }
  }

  vec3 bg = sampleBgStars(rd);
  vec3 finalCol = clamp(accum + trans * bg, vec3(0.0), vec3(38.0));
  fragColor = vec4(finalCol, 1.0);
}
`;
