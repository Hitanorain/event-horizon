// Cinematic WebGL2 GLSL 300 es Shaders for the Observable Universe Scene:
// - 140k Multi-Scale Galaxy & Cosmic Web Point Shader
// - Animated Laniakea Gravitational Flow Streamlines & Dark Matter Web Strands
// - Translucent Planck Satellite CMB Primordial Horizon Sphere

export const UNIVERSE_POINT_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;
layout(location = 2) in vec3 aMeta; // (size, lum, kind: 0=famous galaxy star, 1=laniakea, 2=cosmic web)

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uViewportHeight;
uniform float uTime;

out vec3 vColor;
out float vSoftness;

void main() {
  vec4 clip = uViewProj * vec4(aPos, 1.0);
  gl_Position = clip;

  float dist = max(length(aPos - uCamPos), 0.6);
  float size = aMeta.x;
  float lum = aMeta.y;
  float kind = aMeta.z;

  float pxSize;
  float brightness;

  if (kind < 0.5) {
    // Detailed individual stars inside Famous 3D Galaxies (Milky Way, Andromeda M31, M87, Sombrero, etc.)
    pxSize = clamp((size * uViewportHeight * 0.055) / dist, 1.15, 7.5);
    // Keep them crisp close up, subtly coalesce into bright galaxy cores from afar
    brightness = lum * clamp(32.0 / (dist + 12.0), 0.25, 1.45) * 0.52;
    vSoftness = 0.0;
  } else if (kind < 1.5) {
    // Laniakea Supercluster galaxies
    pxSize = clamp((size * uViewportHeight * 0.14) / dist, 1.15, 9.5);
    brightness = lum * clamp(140.0 / (dist + 45.0), 0.32, 1.35) * 0.44;
    vSoftness = 0.35;
  } else {
    // 93-Billion-Light-Year Cosmic Web superclusters & filament nodes
    pxSize = clamp((size * uViewportHeight * 0.26) / dist, 1.10, 10.5);
    // Gentle distance boost so the full 930-Gly cosmic spiderweb glows richly from afar!
    float webVis = smoothstep(14.0, 75.0, dist);
    brightness = lum * (0.25 + 0.75 * webVis) * clamp(320.0 / (dist + 120.0), 0.38, 1.25) * 0.38;
    vSoftness = 0.55;
  }

  gl_PointSize = pxSize;
  vColor = aColor * brightness;
}
`;

export const UNIVERSE_POINT_FRAG = `#version 300 es
precision highp float;

in vec3 vColor;
in float vSoftness;
out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 >= 1.0) discard;
  float r = sqrt(r2);

  float core = exp(-r2 * mix(22.0, 8.5, vSoftness));
  float halo = exp(-r * mix(4.8, 3.2, vSoftness)) * mix(0.24, 0.42, vSoftness);
  float alpha = (core + halo) * smoothstep(1.0, 0.65, r);

  fragColor = vec4(vColor * alpha, 1.0);
}
`;

// =============================================================================
// 2. Animated Laniakea Gravitational Flow Streamlines & Dark Matter Web Strands
// =============================================================================
export const STREAMLINE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aFlow; // (u: 0..1 along curve, seed, type: 0=laniakea, 1=home/virgo stream, 2=dark matter web)

uniform mat4 uViewProj;

out vec3 vFlow;

void main() {
  vFlow = aFlow;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const STREAMLINE_FRAG = `#version 300 es
precision highp float;

in vec3 vFlow;
out vec4 fragColor;

uniform float uTime;
uniform float uStrength;

void main() {
  if (uStrength <= 0.005) discard;

  float u = clamp(vFlow.x, 0.0, 1.0);
  float seed = vFlow.y;
  float type = vFlow.z;

  if (type > 1.5) {
    // Translucent 3D Dark Matter Cosmic Web Filament Strands
    float pulse = 0.72 + 0.28 * sin(uTime * 0.45 + seed + u * 3.14159);
    vec3 col = vec3(0.32, 0.36, 0.92) * 0.19 * pulse * uStrength;
    fragColor = vec4(col, 1.0);
    return;
  }

  // Laniakea Gravitational Watershed Streamlines flowing continuously toward the Great Attractor (u: 0 -> 1)!
  float head = fract(uTime * 0.26 + seed * 0.073);
  float distToPulse = fract(head - u);
  // Crisp comet-like glowing pulse streaming along each tributary curve
  float pulse = exp(-distToPulse * 7.5) * 1.45;
  float baseLine = 0.22 + 0.32 * smoothstep(0.0, 0.85, u);
  float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.94, u);

  vec3 col;
  if (type > 0.5) {
    // Highlighted Milky Way & Virgo tributary streams (luminous cyan-gold!)
    col = mix(vec3(0.32, 0.86, 1.35), vec3(1.55, 1.15, 0.52), smoothstep(0.35, 0.95, u));
    col *= (baseLine * 1.6 + pulse * 1.45);
  } else {
    // Laniakea tributary filaments (Nature 2014 ice-blue -> golden convergence at Great Attractor)
    col = mix(vec3(0.28, 0.58, 1.18), vec3(1.25, 0.84, 0.44), pow(u, 1.8));
    col *= (baseLine + pulse * 0.95);
  }

  fragColor = vec4(col * endFade * uStrength * 0.58, 1.0);
}
`;

// =============================================================================
// 3. Translucent Planck Satellite CMB Primordial Horizon Sphere (R = 465)
// =============================================================================
export const CMB_SPHERE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vLocalDir;
out vec3 vWorldPos;
out vec3 vWorldNorm;

void main() {
  vLocalDir = normalize(aPos);
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = normalize(aNorm);
  gl_Position = uViewProj * wp;
}
`;

export const CMB_SPHERE_FRAG = `#version 300 es
precision highp float;

in vec3 vLocalDir;
in vec3 vWorldPos;
in vec3 vWorldNorm;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uOpacity;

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
    mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
        mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
        mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise3(p);
    p = p * 2.08 + vec3(7.3, 4.1, 9.7);
    a *= 0.5;
  }
  return v;
}

// Authentic Planck Satellite CMB Temperature Fluctuation Palette
vec3 planckPalette(float t) {
  vec3 c0 = vec3(0.04, 0.14, 0.52); // Deep cold spot blue
  vec3 c1 = vec3(0.12, 0.58, 0.78); // Cool cyan
  vec3 c2 = vec3(0.32, 0.76, 0.48); // Mean turquoise-green
  vec3 c3 = vec3(0.95, 0.72, 0.22); // Warm golden amber
  vec3 c4 = vec3(0.88, 0.26, 0.10); // Hot primordial peak

  if (t < 0.25) return mix(c0, c1, t / 0.25);
  if (t < 0.50) return mix(c1, c2, (t - 0.25) / 0.25);
  if (t < 0.75) return mix(c2, c3, (t - 0.50) / 0.25);
  return mix(c3, c4, (t - 0.75) / 0.25);
}

void main() {
  if (uOpacity <= 0.005) discard;

  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.2);

  // Multi-scale acoustic peak primordial temperature ripples
  vec3 p = normalize(vLocalDir);
  float n = fbm(p * 6.5) * 0.65 + noise3(p * 18.0) * 0.35;
  float t = clamp((n - 0.24) * 1.85, 0.0, 1.0);
  vec3 cmbCol = planckPalette(t);

  // Subtle celestial coordinate latitude/longitude horizon grid
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);
  float gLat = smoothstep(0.985, 1.0, abs(cos(lat * 6.0)));
  float gLon = smoothstep(0.992, 1.0, abs(cos(lon * 6.0)));
  float grid = max(gLat, gLon) * 0.22;

  // Higher translucency in center so Cosmic Web shines through; luminous CMB shell rim!
  float camDist = length(uCamPos);
  float outsideBoost = smoothstep(380.0, 620.0, camDist);
  float alpha = clamp((0.06 + 0.28 * outsideBoost + 0.42 * rim) * uOpacity, 0.0, 0.72);

  vec3 col = cmbCol * (0.42 + 0.85 * rim) + vec3(0.45, 0.72, 1.0) * grid;
  fragColor = vec4(col, alpha);
}
`;
