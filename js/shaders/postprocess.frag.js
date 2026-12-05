// Cinematic HDR Post-Processing Shaders:
// - Karis-weighted Bright Extract
// - 13-tap Downsample / 9-tap Tent Upsample Bloom Pyramid
// - Horizontal Anamorphic Lens Flare
// - ACES Filmic Tone Mapping + Chromatic Dispersion + Vignette + Film Grain

export const BRIGHT_EXTRACT_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform vec2 uTexelSize;
uniform float uThreshold;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Guard against RGBA16F half-float Inf / NaN from dense additive particle overlap
vec3 safeSample(sampler2D tex, vec2 uv) {
  vec3 c = texture(tex, uv).rgb;
  bvec3 bad = bvec3(isnan(c.r) || isinf(c.r), isnan(c.g) || isinf(c.g), isnan(c.b) || isinf(c.b));
  c = mix(c, vec3(32.0), bad);
  return clamp(c, vec3(0.0), vec3(32.0));
}

vec3 softThreshold(vec3 c, float threshold) {
  float br = max(c.r, max(c.g, c.b));
  float knee = threshold * 0.55;
  float soft = br - threshold + knee;
  soft = clamp(soft, 0.0, 2.0 * knee);
  soft = soft * soft / max(4.0 * knee, 1e-4);
  float contrib = max(soft, br - threshold) / max(br, 1e-4);
  return c * max(contrib, 0.0);
}

void main() {
  // 5-tap Karis-weighted anti-firefly downsample
  vec2 d = uTexelSize;
  vec3 c0 = safeSample(uTexture, vUv);
  vec3 c1 = safeSample(uTexture, vUv + vec2(-d.x, -d.y));
  vec3 c2 = safeSample(uTexture, vUv + vec2( d.x, -d.y));
  vec3 c3 = safeSample(uTexture, vUv + vec2(-d.x,  d.y));
  vec3 c4 = safeSample(uTexture, vUv + vec2( d.x,  d.y));

  float w0 = 1.0 / (1.0 + luma(c0));
  float w1 = 1.0 / (1.0 + luma(c1));
  float w2 = 1.0 / (1.0 + luma(c2));
  float w3 = 1.0 / (1.0 + luma(c3));
  float w4 = 1.0 / (1.0 + luma(c4));

  vec3 avg = (c0 * w0 * 2.0 + c1 * w1 + c2 * w2 + c3 * w3 + c4 * w4) / (2.0 * w0 + w1 + w2 + w3 + w4);
  vec3 bright = softThreshold(avg, uThreshold);
  fragColor = vec4(bright, 1.0);
}
`;

export const BLUR_DOWN_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform vec2 uTexelSize;

void main() {
  // Jimenez 13-tap downsample filter (zero ringing, silky wide bloom)
  vec2 o = uTexelSize;
  vec3 a = texture(uTexture, vUv + vec2(-2.0 * o.x,  2.0 * o.y)).rgb;
  vec3 b = texture(uTexture, vUv + vec2( 0.0,        2.0 * o.y)).rgb;
  vec3 c = texture(uTexture, vUv + vec2( 2.0 * o.x,  2.0 * o.y)).rgb;

  vec3 d = texture(uTexture, vUv + vec2(-2.0 * o.x,  0.0)).rgb;
  vec3 e = texture(uTexture, vUv).rgb;
  vec3 f = texture(uTexture, vUv + vec2( 2.0 * o.x,  0.0)).rgb;

  vec3 g = texture(uTexture, vUv + vec2(-2.0 * o.x, -2.0 * o.y)).rgb;
  vec3 h = texture(uTexture, vUv + vec2( 0.0,       -2.0 * o.y)).rgb;
  vec3 i = texture(uTexture, vUv + vec2( 2.0 * o.x, -2.0 * o.y)).rgb;

  vec3 j = texture(uTexture, vUv + vec2(-o.x,  o.y)).rgb;
  vec3 k = texture(uTexture, vUv + vec2( o.x,  o.y)).rgb;
  vec3 l = texture(uTexture, vUv + vec2(-o.x, -o.y)).rgb;
  vec3 m = texture(uTexture, vUv + vec2( o.x, -o.y)).rgb;

  vec3 col = e * 0.125;
  col += (a + c + g + i) * 0.03125;
  col += (b + d + f + h) * 0.0625;
  col += (j + k + l + m) * 0.125;

  fragColor = vec4(col, 1.0);
}
`;

export const BLUR_UP_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform sampler2D uAddTexture;
uniform vec2 uTexelSize;
uniform float uSpread;

void main() {
  // 9-tap tent filter upsample blended with higher-res mip
  vec2 d = uTexelSize * uSpread;

  vec3 c = texture(uTexture, vUv).rgb * 4.0;
  c += (texture(uTexture, vUv + vec2(-d.x,  0.0)).rgb +
        texture(uTexture, vUv + vec2( d.x,  0.0)).rgb +
        texture(uTexture, vUv + vec2( 0.0, -d.y)).rgb +
        texture(uTexture, vUv + vec2( 0.0,  d.y)).rgb) * 2.0;
  c += (texture(uTexture, vUv + vec2(-d.x, -d.y)).rgb +
        texture(uTexture, vUv + vec2( d.x, -d.y)).rgb +
        texture(uTexture, vUv + vec2(-d.x,  d.y)).rgb +
        texture(uTexture, vUv + vec2( d.x,  d.y)).rgb);
  c *= (1.0 / 16.0);

  vec3 prev = texture(uAddTexture, vUv).rgb;
  fragColor = vec4(prev + c * 0.85, 1.0);
}
`;

export const ANAMORPHIC_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform vec2 uTexelSize;
uniform float uStretch;

void main() {
  // Wide horizontal cinema anamorphic streak filter
  vec3 acc = vec3(0.0);
  float wSum = 0.0;
  const int SAMPLES = 16;
  for (int i = -SAMPLES; i <= SAMPLES; i++) {
    float fi = float(i);
    float w = exp(-abs(fi) * 0.18);
    vec2 uv = vUv + vec2(fi * uTexelSize.x * uStretch, 0.0);
    if (uv.x >= 0.0 && uv.x <= 1.0) {
      acc += texture(uTexture, uv).rgb * w;
      wSum += w;
    }
  }
  vec3 streak = acc / max(wSum, 1e-4);
  // Subtle cool-amber cinema lens coating tint
  streak *= vec3(0.92, 0.96, 1.18);
  fragColor = vec4(streak, 1.0);
}
`;

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform sampler2D uAnamorphicTex;

uniform float uExposure;
uniform float uBloomIntensity;
uniform float uAnamorphicIntensity;
uniform float uChromaticAberration;
uniform float uFilmGrain;
uniform float uTime;

// ACES Filmic Tone Mapping (Stephen Hill / Krzysztof Narkowicz refined curve)
vec3 acesFilmic(vec3 x) {
  const mat3 acesIn = mat3(
    0.59719, 0.07600, 0.02840,
    0.35458, 0.90834, 0.13383,
    0.04823, 0.01566, 0.83777
  );
  const mat3 acesOut = mat3(
     1.60475, -0.10208, -0.00327,
    -0.53108,  1.10813, -0.07276,
    -0.07367, -0.00605,  1.07602
  );
  vec3 v = acesIn * x;
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return clamp(acesOut * (a / b), 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 safeSceneSample(sampler2D tex, vec2 uv) {
  vec3 c = texture(tex, uv).rgb;
  bvec3 bad = bvec3(isnan(c.r) || isinf(c.r), isnan(c.g) || isinf(c.g), isnan(c.b) || isinf(c.b));
  return clamp(mix(c, vec3(32.0), bad), vec3(0.0), vec3(48.0));
}

void main() {
  vec2 centered = vUv - 0.5;
  float r2 = dot(centered, centered);

  // Subtle radial optical chromatic aberration toward frame edges
  vec3 sceneCol;
  if (uChromaticAberration > 0.005) {
    vec2 caOffset = centered * r2 * 0.016 * uChromaticAberration;
    sceneCol.r = safeSceneSample(uSceneTex, vUv + caOffset).r;
    sceneCol.g = safeSceneSample(uSceneTex, vUv).g;
    sceneCol.b = safeSceneSample(uSceneTex, vUv - caOffset).b;
  } else {
    sceneCol = safeSceneSample(uSceneTex, vUv);
  }

  vec3 bloom = safeSceneSample(uBloomTex, vUv);
  vec3 flare = safeSceneSample(uAnamorphicTex, vUv);

  // Combine linear HDR light
  vec3 hdr = sceneCol
           + bloom * (uBloomIntensity * 0.36)
           + flare * (uAnamorphicIntensity * 0.24);

  // Exposure & ACES Filmic Tone Mapping
  vec3 mapped = acesFilmic(hdr * uExposure);

  // Subtle cinema vignette
  float vignette = 1.0 - smoothstep(0.32, 1.25, r2 * 1.65) * 0.34;
  mapped *= vignette;

  // Linear to sRGB gamma
  vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));

  // Fine organic IMAX film grain (reduces banding in deep space shadows too)
  if (uFilmGrain > 0.001) {
    float n = hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5;
    srgb += n * (0.045 * uFilmGrain);
  }

  fragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}
`;
