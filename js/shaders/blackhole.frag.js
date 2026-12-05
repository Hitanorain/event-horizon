// Relativistic Kerr-Schwarzschild Black Hole Raytracing Fragment Shader (WebGL2 / GLSL 300 es)

export const BLACKHOLE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;

// Camera uniforms
uniform vec3 uCamPos;
uniform mat3 uCamBasis; // columns: right, up, forward
uniform float uTanHalfFov;

// Black hole physics uniforms
uniform float uMass;          // Relative mass (Rs = 2.0 * uMass)
uniform float uSpin;          // Kerr spin a* in [0, 0.998]
uniform float uIscoRs;        // Prograde ISCO radius in units of Rs
uniform float uLensing;       // Gravitational lensing multiplier
uniform float uDoppler;       // Relativistic Doppler beaming strength

// Accretion disk uniforms
uniform float uDiskDensity;
uniform float uDiskOuterRadius;
uniform float uDiskThickness;
uniform float uDiskTemp;      // Peak temperature in Kelvin
uniform float uDiskTurbulence;
uniform float uDiskSpeed;
uniform float uJetIntensity;

// Celestial bodies & deep space uniforms
uniform float uShowPlanet;
uniform vec3 uPlanetPos;
uniform float uPlanetRadius;

uniform float uShowCompanion;
uniform vec3 uStarPos;
uniform float uStarRadius;

uniform float uShowGalaxy;
uniform vec3 uGalaxyDir;

uniform float uStarDensity;
uniform float uNebulaIntensity;

// Quality
uniform int uMaxSteps;
uniform float uStepScale;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

// -----------------------------------------------------------------------------
// Precision-safe hashes (no sin() banding across mobile/desktop GPUs)
// -----------------------------------------------------------------------------
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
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

// Interleaved Gradient Noise for banding-free raymarch jitter
float ign(vec2 fragCoord) {
  return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
}

// Smooth 3D value noise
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

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);

  return mix(nxy0, nxy1, f.z);
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  mat3 rot = mat3(
     0.80,  0.60,  0.00,
    -0.60,  0.80,  0.00,
     0.00,  0.00,  1.00
  );
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = rot * p * 2.07 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

// -----------------------------------------------------------------------------
// Physical Blackbody Radiation Spectrum (Linear HDR RGB from Kelvin)
// -----------------------------------------------------------------------------
vec3 blackbody(float kelvin) {
  float t = clamp(kelvin, 900.0, 38000.0) / 100.0;
  vec3 col;

  // Red channel
  if (t <= 66.0) {
    col.r = 1.0;
  } else {
    col.r = clamp(1.292936 * pow(t - 60.0, -0.1332047592), 0.0, 1.0);
  }

  // Green channel
  if (t <= 66.0) {
    col.g = clamp(0.39008157 * log(max(t, 1.0)) - 0.63184144, 0.0, 1.0);
  } else {
    col.g = clamp(1.1298908 * pow(t - 60.0, -0.0755148492), 0.0, 1.0);
  }

  // Blue channel
  if (t >= 66.0) {
    col.b = 1.0;
  } else if (t <= 19.0) {
    col.b = 0.0;
  } else {
    col.b = clamp(0.54320679 * log(max(t - 10.0, 1.0)) - 1.19625408, 0.0, 1.0);
  }

  // Convert sRGB-like curve to linear light & preserve deep red ember tail
  vec3 lin = pow(max(col, vec3(0.0)), vec3(2.2));
  float ember = smoothstep(900.0, 2200.0, kelvin);
  lin.r *= mix(0.35, 1.0, ember);
  lin.g *= mix(0.06, 1.0, smoothstep(1100.0, 2800.0, kelvin));
  return lin;
}

// -----------------------------------------------------------------------------
// Geodesic Acceleration: Exact Schwarzschild + Kerr Frame-Dragging Correction
// -----------------------------------------------------------------------------
vec3 geodesicAccel(vec3 pos, vec3 vel, float Rs, float h2, float lz) {
  float r2 = dot(pos, pos);
  float r = sqrt(r2);
  float r5 = r2 * r2 * r + 1e-5;

  // Kerr prograde/retrograde effective photon sphere shift:
  // Prograde (lz > 0) photons can skim closer to horizon; retrograde (lz < 0) are captured wider
  float kerrMod = clamp(1.0 - 0.34 * uSpin * lz * (Rs / max(r, 0.75 * Rs)), 0.56, 1.46);

  // Exact relativistic Schwarzschild term: a = -1.5 * Rs * h^2 / r^5 * pos
  vec3 acc = -1.5 * Rs * uLensing * kerrMod * (h2 / r5) * pos;

  // Subtle gravitomagnetic Lense-Thirring twist around spin axis +Y
  if (uSpin > 0.01) {
    vec3 J = vec3(0.0, uSpin * Rs * Rs, 0.0);
    // Magnetic-like dipole field B_g ~ (3*(J.r_hat)*r_hat - J) / r^3
    vec3 rHat = pos / max(r, 1e-4);
    vec3 Bg = (3.0 * dot(J, rHat) * rHat - J) / (r2 * r + 0.15 * Rs * Rs * Rs);
    acc += 0.22 * uLensing * cross(vel, Bg);
  }

  return acc;
}

// -----------------------------------------------------------------------------
// Exact Ray-Segment vs Sphere Intersection (supports lensed secondary images!)
// -----------------------------------------------------------------------------
bool intersectSphereSegment(vec3 p0, vec3 p1, vec3 center, float radius, out float tHit, out vec3 hitPos, out vec3 hitNorm) {
  vec3 seg = p1 - p0;
  float segLen = length(seg);
  if (segLen < 1e-6) return false;
  vec3 rd = seg / segLen;
  vec3 oc = p0 - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - radius * radius;
  float disc = b * b - c;
  if (disc < 0.0) return false;
  float sqrtD = sqrt(disc);
  float t = -b - sqrtD;
  if (t < 0.0 || t > segLen) return false;
  tHit = t / segLen;
  hitPos = p0 + rd * t;
  hitNorm = normalize(hitPos - center);
  return true;
}

// -----------------------------------------------------------------------------
// Procedural Volumetric Accretion Disk Evaluation
// -----------------------------------------------------------------------------
void sampleAccretionDisk(
  vec3 p,
  vec3 rayDir,
  float Rs,
  float rIn,
  float rOut,
  out vec3 emission,
  out float opticalDensity
) {
  emission = vec3(0.0);
  opticalDensity = 0.0;

  if (uDiskDensity <= 0.001) return;

  float rXZ = length(p.xz);
  if (rXZ < rIn * 0.72 || rXZ > rOut * 1.08) return;

  // Flared vertical thickness profile (thin near ISCO, softly flaring outward)
  float radialNorm = clamp((rXZ - rIn) / max(rOut - rIn, 0.5), 0.0, 1.0);
  float halfH = uDiskThickness * Rs * (0.14 + 0.52 * pow(radialNorm, 0.72));
  float absY = abs(p.y);
  if (absY > halfH * 3.2) return;

  // Smooth vertical Gaussian density falloff
  float yRatio = absY / max(halfH, 0.015);
  float vertProfile = exp(-1.85 * yRatio * yRatio);

  // Inner plunging region & smooth outer edge
  float innerFade = smoothstep(rIn * 0.78, rIn * 1.18, rXZ);
  float outerFade = 1.0 - smoothstep(rOut * 0.58, rOut * 1.04, rXZ);
  float radialEnvelope = innerFade * outerFade;
  if (radialEnvelope <= 0.001) return;

  // Differential Keplerian orbital angular velocity
  float rOverRs = max(rXZ / Rs, 0.65);
  float omega = 1.65 / (pow(rOverRs, 1.38) + 0.35 * uSpin);
  float angle = atan(p.z, p.x);

  // Dual-phase flow advection prevents differential shear from over-winding over time
  float flowT = uTime * uDiskSpeed * 0.28;
  float phase0 = fract(flowT);
  float phase1 = fract(flowT + 0.5);
  float blend = abs(2.0 * phase0 - 1.0);

  // Logarithmic spiral coordinates
  float logR = log(max(rXZ / Rs, 0.5));
  float spiral0 = angle - logR * 3.8 + phase0 * omega * 6.5;
  float spiral1 = angle - logR * 3.8 + phase1 * omega * 6.5;

  // Sample 3D cylindrical-wrapped FBM so there is ZERO seam at angle = +/- PI
  vec3 c0 = vec3(cos(spiral0) * 1.85, sin(spiral0) * 1.85, logR * 3.6 + p.y * 1.4 / max(halfH, 0.1));
  vec3 c1 = vec3(cos(spiral1) * 1.85, sin(spiral1) * 1.85, logR * 3.6 + p.y * 1.4 / max(halfH, 0.1));

  float f0 = fbm3(c0 * vec3(1.15, 1.15, 1.35) + vec3(0.0, 0.0, -phase0 * 1.2));
  float f1 = fbm3(c1 * vec3(1.15, 1.15, 1.35) + vec3(0.0, 0.0, -phase1 * 1.2));
  float fbmVal = mix(f0, f1, blend);

  // Fine high-frequency magnetic plasma streaks (MRI filaments)
  float streak0 = noise3(vec3(cos(spiral0 * 2.0) * 2.8, sin(spiral0 * 2.0) * 2.8, logR * 12.5 - phase0 * 2.5));
  float streak1 = noise3(vec3(cos(spiral1 * 2.0) * 2.8, sin(spiral1 * 2.0) * 2.8, logR * 12.5 - phase1 * 2.5));
  float streaks = mix(streak0, streak1, blend);

  // Subtle concentric Keplerian rings + turbulent wisps
  float rings = 0.5 + 0.5 * sin(logR * 24.0 - uTime * uDiskSpeed * 0.8 + fbmVal * 4.5);
  float filament = mix(0.62, pow(clamp(fbmVal * 1.15 + streaks * 0.42 + rings * 0.18 - 0.22, 0.0, 1.35), 1.45), uDiskTurbulence);

  // Hot inner core plasma ring right outside ISCO
  float iscoD = (rXZ - rIn * 1.12) / (0.65 * Rs);
  float iscoBoost = exp(-(iscoD * iscoD)) * 0.85;
  float density = radialEnvelope * vertProfile * (filament + iscoBoost * 0.45) * uDiskDensity;

  // Novikov-Thorne temperature profile: hottest near inner edge, cooler outward
  float tempProfile = pow(clamp(rIn / max(rXZ, rIn * 0.8), 0.08, 1.25), 0.68);
  // Subtle plasma hotspot variation
  float localTemp = uDiskTemp * (0.28 + 1.02 * tempProfile) * (0.78 + 0.42 * fbmVal + 0.25 * iscoBoost);

  // Relativistic Doppler Beaming + Gravitational Redshift
  // Disk moves counter-clockwise around +Y: tangent = normalize(vec3(p.z, 0, -p.x))
  // At x < 0 (left side from +Z camera), tangent = (0, 0, +1) -> approaching camera!
  vec3 vDir = normalize(vec3(p.z, 0.0, -p.x));
  float beta = clamp(sqrt(0.5 * Rs / max(rXZ - 0.35 * Rs, 0.32 * Rs)), 0.05, 0.68);
  float gamma = inversesqrt(max(1.0 - beta * beta, 0.15));

  // Photon moves opposite to our backward-marched rayDir
  vec3 photonDir = -normalize(rayDir);
  float cosAlpha = dot(vDir, photonDir);
  float dopplerFactor = 1.0 / (gamma * (1.0 - beta * cosAlpha));
  float gravRedshift = sqrt(clamp(1.0 - 0.88 * Rs / max(rXZ, Rs * 0.94), 0.14, 1.0));

  float g = mix(1.0, dopplerFactor * gravRedshift, uDoppler);

  // Observed shifted blackbody temperature & cinematic relativistic beaming boost
  float obsTemp = localTemp * clamp(g, 0.40, 2.25);
  float beaming = pow(clamp(g, 0.28, 1.85), 2.35);

  vec3 bbCol = blackbody(obsTemp);

  // Rich cinematic HDR luminosity (preserves golden/amber/crimson filaments without clipping)
  float radialLum = pow(tempProfile, 1.50) * 2.35 + iscoBoost * 1.45;

  emission = bbCol * density * radialLum * beaming;
  opticalDensity = density * 1.12;
}

// -----------------------------------------------------------------------------
// Relativistic Blandford-Znajek Polar Jets
// -----------------------------------------------------------------------------
vec3 samplePolarJets(vec3 p, vec3 rayDir, float Rs) {
  if (uJetIntensity <= 0.001) return vec3(0.0);

  float ay = abs(p.y);
  if (ay < 0.75 * Rs || ay > 46.0 * Rs) return vec3(0.0);

  float rXZ = length(p.xz);
  // Parabolic collimated magnetic funnel
  float jetRad = 0.32 * Rs + 0.085 * pow(ay, 1.12);
  if (rXZ > jetRad * 2.6) return vec3(0.0);

  float radialFalloff = exp(-2.2 * (rXZ * rXZ) / max(jetRad * jetRad, 0.01));
  float baseFade = smoothstep(0.75 * Rs, 2.6 * Rs, ay);
  float tipFade = 1.0 - smoothstep(14.0 * Rs, 44.0 * Rs, ay);

  float angle = atan(p.z, p.x);
  float signY = sign(p.y);
  // Helical outward-streaming magnetized plasma knots
  float flow = ay * 0.55 - uTime * (2.6 + 1.4 * uSpin);
  float helix = 0.5 + 0.5 * sin(angle * 2.0 - signY * ay * 0.85 + uTime * 2.2);
  float turb = noise3(vec3(p.xz * (1.8 / max(jetRad, 0.2)), flow));
  float shocks = 0.55 + 0.45 * pow(turb * 0.7 + helix * 0.3, 1.6);

  // Mild relativistic beaming toward camera for the approaching polar jet
  vec3 jetVelDir = vec3(0.0, signY, 0.0);
  float jetCos = dot(jetVelDir, -normalize(rayDir));
  float jetDoppler = mix(1.0, clamp(1.0 + 0.48 * jetCos, 0.45, 1.75), uDoppler * 0.75);

  vec3 coreCol = vec3(0.55, 0.78, 1.35);
  vec3 sheathCol = vec3(0.35, 0.28, 0.95);
  vec3 col = mix(sheathCol, coreCol, radialFalloff * 0.85);

  float intensity = radialFalloff * baseFade * tipFade * shocks * jetDoppler * uJetIntensity * 0.72;
  return col * intensity;
}

// -----------------------------------------------------------------------------
// Orbiting Exoplanet Shading (Miller-like Ocean & Atmospheric World)
// -----------------------------------------------------------------------------
vec3 shadeExoplanet(vec3 hitPos, vec3 N, vec3 rayDir, float Rs) {
  vec3 V = -normalize(rayDir);
  // Primary light source is the blazing black hole accretion disk at origin
  vec3 toBH = normalize(-hitPos);

  // Rotate planet slowly on its own axis
  float spinAng = uTime * 0.14;
  float cs = cos(spinAng), sn = sin(spinAng);
  vec3 localN = vec3(cs * N.x - sn * N.z, N.y, sn * N.x + cs * N.z);

  // Procedural continents, deep oceans, and swirling atmospheric cloud bands
  float continent = fbm3(localN * 3.2 + vec3(2.4, -1.1, 0.7));
  float clouds = fbm3(localN * 5.2 + vec3(uTime * 0.04, 1.5, -uTime * 0.03));
  float cloudMask = smoothstep(0.46, 0.74, clouds);

  vec3 oceanCol = vec3(0.025, 0.095, 0.21);
  vec3 landCol = mix(vec3(0.14, 0.16, 0.19), vec3(0.48, 0.44, 0.38), smoothstep(0.54, 0.76, continent));
  vec3 surfaceCol = mix(oceanCol, landCol, smoothstep(0.52, 0.58, continent));
  surfaceCol = mix(surfaceCol, vec3(0.78, 0.84, 0.90), cloudMask * 0.85);

  // Soft wrap diffuse illumination from the extended accretion disk
  float ndl = dot(N, toBH);
  float diffuse = smoothstep(-0.18, 0.85, ndl);

  // Disk illumination color driven by disk temperature & visibility
  vec3 diskLightCol = blackbody(uDiskTemp * 1.05) * (0.45 + 1.15 * min(uDiskDensity, 1.6));
  // Subtle ambient starlight on night side
  vec3 ambient = vec3(0.015, 0.022, 0.038);

  // Specular glint on open ocean water
  vec3 H = normalize(toBH + V);
  float oceanMask = (1.0 - smoothstep(0.50, 0.56, continent)) * (1.0 - cloudMask * 0.9);
  float spec = pow(max(dot(N, H), 0.0), 42.0) * oceanMask * 0.9 * max(ndl, 0.0);

  // Lush Rayleigh atmospheric Fresnel rim scatter
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
  float rimLight = smoothstep(-0.35, 0.65, ndl);
  vec3 atmosCol = mix(vec3(0.22, 0.55, 1.05), diskLightCol * 1.2, 0.35) * fresnel * (0.18 + 1.45 * rimLight);

  // Subtle companion star secondary rim light if enabled
  vec3 secondary = vec3(0.0);
  if (uShowCompanion > 0.5) {
    vec3 toStar = normalize(uStarPos - hitPos);
    float starDiff = max(dot(N, toStar), 0.0);
    secondary = surfaceCol * vec3(0.45, 0.72, 1.2) * starDiff * 0.35;
  }

  return surfaceCol * (ambient + diskLightCol * diffuse * 1.15) + diskLightCol * spec + atmosCol + secondary;
}

// -----------------------------------------------------------------------------
// Orbiting Companion Star Surface Shading (Blue-White Supergiant)
// -----------------------------------------------------------------------------
vec3 shadeCompanionStar(vec3 N, vec3 rayDir) {
  vec3 V = -normalize(rayDir);
  float ndv = max(dot(N, V), 0.0);

  // Animated convective stellar granulation
  float gran = fbm3(N * 7.5 + vec3(uTime * 0.25, -uTime * 0.18, uTime * 0.12));
  float limb = pow(ndv, 0.55);

  vec3 coreCol = blackbody(14500.0);
  vec3 limbCol = blackbody(7800.0);
  vec3 col = mix(limbCol, coreCol, limb * (0.75 + 0.35 * gran));

  // Intense HDR stellar surface radiance (triggers cinematic bloom & Einstein ring!)
  return col * (4.2 + 2.2 * gran * limb);
}

// -----------------------------------------------------------------------------
// Deep Space: Cubed-Sphere Crisp Starfield + Milky Way + Lensed Spiral Galaxy
// -----------------------------------------------------------------------------
vec3 starLayer(vec3 dir, float scale, float density, float brightnessScale) {
  // Project onto dominant cube face to eliminate polar pinching completely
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

  vec2 seed = cell + vec2(faceId * 137.0, faceId * 293.0);
  vec3 rnd = hash32(seed);

  // Probability threshold controls star count
  if (rnd.z > density) return vec3(0.0);

  // Jitter star center safely inside [0.18, 0.82] so it never clips cell edges
  vec2 center = 0.18 + 0.64 * rnd.xy;
  float d = length(f - center);

  // Magnitude distribution (many faint stars, few brilliant beacons)
  float mag = pow(hash12(seed + 19.7), 4.2);
  float starRad = mix(0.032, 0.095, mag);
  float core = exp(- (d * d) / max(starRad * starRad * 0.24, 1e-5));
  float halo = exp(- d / max(starRad * 0.9, 1e-4)) * 0.28 * mag;

  // Realistic stellar spectral classes (M-red -> G-gold -> A-white -> O-blue)
  float tempPick = hash12(seed + 71.3);
  float starTemp = mix(3400.0, 22000.0, pow(tempPick, 2.2));
  vec3 col = blackbody(starTemp);

  float lum = (0.14 + 3.8 * mag) * brightnessScale;
  return col * (core + halo) * lum;
}

vec3 sampleSpiralGalaxy(vec3 dir, vec3 galDir) {
  if (uShowGalaxy < 0.5) return vec3(0.0);

  // Build orthonormal tangent frame centered on galDir
  vec3 upRef = abs(galDir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 gRight = normalize(cross(upRef, galDir));
  vec3 gUp = cross(galDir, gRight);

  float cosAng = dot(dir, galDir);
  if (cosAng < 0.76) return vec3(0.0);

  vec2 p = vec2(dot(dir, gRight), dot(dir, gUp));

  // Tilt the spiral galaxy into an elegant 3D inclined perspective
  float rot = 0.52;
  float c = cos(rot), s = sin(rot);
  p = mat2(c, -s, s, c) * p;
  p.y *= 1.85; // Elliptical foreshortening

  float r = length(p);
  if (r > 0.34) return vec3(0.0);

  float ang = atan(p.y, p.x);
  float rn = r / 0.29;

  // Bright warm galactic bulge
  float bulge = exp(-rn * rn * 14.0) * 4.6 + exp(-rn * 5.8) * 1.15;

  // Grand-design 2-arm logarithmic spiral structure
  float spiralPhase = ang * 2.0 - log(max(rn, 0.015)) * 5.2;
  float arm1 = pow(0.5 + 0.5 * cos(spiralPhase), 2.2);
  float arm2 = pow(0.5 + 0.5 * cos(spiralPhase + 1.15), 3.6) * 0.45;
  float clumping = fbm3(vec3(p * 22.0, 1.7));

  float diskMask = exp(-rn * 2.8) * smoothstep(0.02, 0.14, rn);
  float arms = (arm1 + arm2) * diskMask * (0.55 + 1.05 * clumping);

  // Dark dust lane hugging the inner spiral edge
  float dust = smoothstep(0.35, 0.85, 0.5 + 0.5 * cos(spiralPhase - 0.65)) * diskMask * 0.42;

  // Pink H-II star-forming knots along spiral arms
  float hii = smoothstep(0.64, 0.86, clumping) * arm1 * diskMask * 0.85;

  vec3 bulgeCol = vec3(1.55, 1.08, 0.68);
  vec3 armCol = vec3(0.50, 0.82, 1.55);
  vec3 hiiCol = vec3(1.45, 0.42, 0.72);

  vec3 col = bulgeCol * bulge + armCol * arms * 1.75 + hiiCol * hii;
  col *= (1.0 - dust);
  return max(col, vec3(0.0));
}

vec3 sampleDeepSpace(vec3 dir) {
  vec3 col = vec3(0.002, 0.003, 0.006);

  // Tilt galactic plane for cinematic composition
  mat3 galRot = mat3(
     0.86,  0.42, -0.28,
    -0.36,  0.89,  0.27,
     0.35, -0.14,  0.92
  );
  vec3 gDir = normalize(galRot * dir);

  // Milky Way galactic band + cosmic dust rifts + subtle emission nebulae
  if (uNebulaIntensity > 0.005) {
    float band = exp(-abs(gDir.y) * 5.2);
    float wideGlow = exp(-abs(gDir.y) * 1.8);

    float nLarge = fbm3(gDir * 2.6 + vec3(1.2, -0.4, 2.8));
    float nDetail = fbm3(gDir * 6.8 + vec3(-3.1, 2.2, 0.9));
    float dustRift = smoothstep(0.34, 0.68, nDetail) * exp(-abs(gDir.y) * 11.5);

    // Warm golden galactic core direction
    float coreFocus = pow(max(dot(gDir, normalize(vec3(0.65, 0.0, 0.76))), 0.0), 3.0);
    vec3 mwCore = vec3(0.55, 0.36, 0.22) * (0.25 + 1.35 * coreFocus);
    vec3 mwBlue = vec3(0.10, 0.19, 0.38);
    vec3 nebulaWarm = vec3(0.32, 0.11, 0.22) * smoothstep(0.45, 0.82, nLarge) * wideGlow;
    vec3 nebulaTeal = vec3(0.06, 0.22, 0.28) * smoothstep(0.52, 0.85, nDetail) * wideGlow;

    vec3 milkyWay = (mix(mwBlue, mwCore, nLarge) * band * (0.35 + 0.95 * nLarge) + nebulaWarm * 0.45 + nebulaTeal * 0.38);
    milkyWay *= (1.0 - 0.72 * dustRift);

    col += milkyWay * uNebulaIntensity * 0.62;
  }

  // Multi-scale razor-sharp HDR starfield (boosted slightly along Milky Way band)
  if (uStarDensity > 0.01) {
    float mwBoost = 1.0 + 0.75 * exp(-abs(gDir.y) * 4.5);
    float d1 = clamp(0.11 * uStarDensity * mwBoost, 0.0, 0.65);
    float d2 = clamp(0.18 * uStarDensity * mwBoost, 0.0, 0.75);
    float d3 = clamp(0.05 * uStarDensity, 0.0, 0.45);

    col += starLayer(dir, 34.0, d3, 1.35);
    col += starLayer(dir, 78.0, d1, 0.85);
    col += starLayer(dir, 155.0, d2, 0.42);
  }

  // Distant lensed spiral galaxy
  col += sampleSpiralGalaxy(dir, uGalaxyDir);

  return col;
}

// -----------------------------------------------------------------------------
// Main Relativistic Geodesic Raymarcher
// -----------------------------------------------------------------------------
void main() {
  // Normalized screen coordinates [-1, 1] corrected for aspect ratio
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  vec3 rd = normalize(
    uCamBasis[2] +
    uCamBasis[0] * (ndc.x * aspect * uTanHalfFov) +
    uCamBasis[1] * (ndc.y * uTanHalfFov)
  );

  float Rs = 2.0 * uMass;
  float rCapture = Rs * (0.96 - 0.14 * uSpin);
  float rIn = max(uIscoRs * Rs, rCapture * 1.12);
  float rOut = max(uDiskOuterRadius * uMass * 2.0, rIn + 2.0 * Rs);

  vec3 pos = uCamPos;
  vec3 vel = rd;

  // Conserved specific angular momentum squared h^2 = |r x v|^2 and spin alignment lz
  vec3 L = cross(pos, vel);
  float h2 = dot(L, L);
  float lz = -L.y / max(sqrt(h2), 1e-4); // +1 prograde (left), -1 retrograde (right)

  // Initial subtle IGN dithering to eliminate volumetric banding
  float jitter = ign(gl_FragCoord.xy);

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;

  bool hitHorizon = false;
  bool hitBody = false;

  float minR = length(pos);
  float maxEscapeR = max(length(uCamPos) + 36.0, 110.0);
  vec3 acc = geodesicAccel(pos, vel, Rs, h2, lz);

  // Advance a fractional jittered step along initial ray
  float initDt = clamp(0.04 * minR, 0.04, 0.4) * uStepScale * jitter;
  pos += vel * initDt;

  for (int i = 0; i < 320; i++) {
    if (i >= uMaxSteps) break;

    float r = length(pos);
    minR = min(minR, r);

    // Event Horizon Capture
    if (r <= rCapture) {
      hitHorizon = true;
      break;
    }

    // Ray escaped far away into deep space
    if (r > maxEscapeR && dot(pos, vel) > 0.0) {
      break;
    }

    // Adaptive step size: fine near photon sphere, accretion disk, and celestial bodies
    float dt = clamp(0.062 * r, 0.042 * Rs, 0.85 * Rs) * uStepScale;

    // Refine near photon sphere for crisp multi-order photon rings
    if (r < 3.4 * Rs) {
      dt *= 0.62;
    }

    // Refine near equatorial accretion disk zone
    float diskBand = max(uDiskThickness * Rs * 2.8, 0.65 * Rs);
    if (abs(pos.y) < diskBand && r < rOut * 1.15) {
      dt = min(dt, clamp(0.048 * r, 0.045 * Rs, 0.28 * Rs) * uStepScale);
    }

    // Refine when approaching orbiting planet or companion star
    if (uShowPlanet > 0.5) {
      float dPlanet = length(pos - uPlanetPos) - uPlanetRadius;
      if (dPlanet < 2.5 * uPlanetRadius) {
        dt = min(dt, max(0.25 * uPlanetRadius, 0.06));
      }
    }
    if (uShowCompanion > 0.5) {
      float dStar = length(pos - uStarPos) - uStarRadius;
      if (dStar < 3.5 * uStarRadius) {
        dt = min(dt, max(0.32 * uStarRadius, 0.08));
      }
    }

    // Symplectic Velocity-Verlet Geodesic Step
    vec3 nextPos = pos + vel * dt + 0.5 * acc * dt * dt;
    vec3 nextAcc = geodesicAccel(nextPos, vel + acc * dt, Rs, h2, lz);
    vec3 nextVel = vel + 0.5 * (acc + nextAcc) * dt;
    // Keep speed normalized in coordinate step representation for stable sampling
    float speed = length(nextVel);
    if (speed > 1e-4) {
      nextVel /= speed;
    }

    // Check intersection with Orbiting Exoplanet (supports secondary lensed images!)
    if (uShowPlanet > 0.5) {
      float tHit;
      vec3 hitPos, hitNorm;
      if (intersectSphereSegment(pos, nextPos, uPlanetPos, uPlanetRadius, tHit, hitPos, hitNorm)) {
        vec3 planetCol = shadeExoplanet(hitPos, hitNorm, vel, Rs);
        accumLight += transmittance * planetCol;
        transmittance = 0.0;
        hitBody = true;
        break;
      }
    }

    // Check intersection & corona glow of Orbiting Companion Star
    if (uShowCompanion > 0.5) {
      float tHit;
      vec3 hitPos, hitNorm;
      if (intersectSphereSegment(pos, nextPos, uStarPos, uStarRadius, tHit, hitPos, hitNorm)) {
        vec3 starCol = shadeCompanionStar(hitNorm, vel);
        accumLight += transmittance * starCol;
        transmittance = 0.0;
        hitBody = true;
        break;
      }

      // Soft volumetric stellar corona halo around companion star
      vec3 midStar = 0.5 * (pos + nextPos) - uStarPos;
      float dStar = length(midStar);
      if (dStar < uStarRadius * 4.5) {
        float corona = exp(-2.4 * max(dStar / uStarRadius - 1.0, 0.0));
        vec3 coronaCol = blackbody(13500.0) * corona * 0.52 * dt / max(uStarRadius, 0.3);
        accumLight += transmittance * coronaCol;
      }
    }

    // Volumetric Accretion Disk Sampling
    vec3 midPos = 0.5 * (pos + nextPos);
    vec3 diskEmit;
    float diskSigma;
    sampleAccretionDisk(midPos, vel, Rs, rIn, rOut, diskEmit, diskSigma);

    if (diskSigma > 1e-4) {
      float stepTau = diskSigma * dt;
      float alpha = 1.0 - exp(-stepTau);
      accumLight += transmittance * diskEmit * dt * 0.82;
      transmittance *= (1.0 - alpha * 0.58);
    }

    // Subtle Equatorial Core Crossing (only near inner photon ring to prevent outer-disk seams)
    if (pos.y * nextPos.y <= 0.0 && uDiskDensity > 0.001) {
      float frac = abs(pos.y) / max(abs(pos.y) + abs(nextPos.y), 1e-5);
      vec3 crossPos = mix(pos, nextPos, frac);
      float rCross = length(crossPos.xz);
      float innerRingMask = smoothstep(rOut * 0.55, rIn * 1.35, rCross);
      if (innerRingMask > 0.01) {
        vec3 crossEmit;
        float crossSigma;
        sampleAccretionDisk(crossPos, vel, Rs, rIn, rOut, crossEmit, crossSigma);
        if (crossSigma > 1e-4) {
          float cosTheta = max(abs(vel.y), 0.28);
          float thinWeight = 0.09 * Rs / cosTheta;
          accumLight += transmittance * crossEmit * thinWeight * innerRingMask * 0.24;
        }
      }
    }

    // Relativistic Polar Jets Volumetric Integration
    if (uJetIntensity > 0.001) {
      vec3 jetEmit = samplePolarJets(midPos, vel, Rs);
      accumLight += transmittance * jetEmit * dt;
    }

    // Early ray termination when optically opaque
    if (transmittance < 0.012) {
      transmittance = 0.0;
      break;
    }

    pos = nextPos;
    vel = nextVel;
    acc = nextAcc;
  }

  // Subtle razor-thin physical photon ring grazing highlight when disk is luminous
  if (!hitHorizon && !hitBody && uDiskDensity > 0.05) {
    float rPhoton = 1.5 * Rs * (1.0 - 0.18 * uSpin * lz);
    float ringDist = abs(minR - rPhoton) / max(Rs, 0.2);
    float photonRing = exp(-ringDist * 34.0) * smoothstep(0.0, 0.5, uDiskDensity) * 0.45;
    vec3 ringCol = blackbody(uDiskTemp * (1.15 + 0.35 * lz * uDoppler));
    accumLight += transmittance * ringCol * photonRing;
  }

  // Escaped rays sample the gravitationally lensed deep space sky
  if (!hitHorizon && !hitBody && transmittance > 0.005) {
    vec3 bgCol = sampleDeepSpace(normalize(vel));
    accumLight += transmittance * bgCol;
  }

  // Clamp extreme HDR spikes safely to prevent RGBA16F NaNs or Inf bloom blowout
  accumLight = clamp(accumLight, vec3(0.0), vec3(65.0));

  fragColor = vec4(accumLight, 1.0);
}
`;
