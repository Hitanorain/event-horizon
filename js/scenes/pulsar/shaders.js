// Procedural 3D Geometry & Shaders for Pulsar Magnetosphere:
// - Ultra-dense Glowing Neutron Star Crust & Magnetic Polar Hotspots
// - True 3D Dipole Magnetic Field Lines (r = L * sin^2(theta) closed loops + open polar flux tubes)
// - Twin Relativistic Synchrotron Lighthouse Cones
// - Chandra-style Glowing Pulsar Wind Nebula (PWN) Equatorial Torus & Relativistic Plasma Particles

export function createDipoleFieldLines(gl) {
  const verts = [];
  const meta = []; // (s: 0..1 along field line, lineType: 0=closed dipole / 1=open polar, seed)

  // 3 nested shells of closed magnetic dipole loops (L = 6.5, 11.5, 18.0), 16 azimuthal planes each
  const shells = [
    { L: 6.2,  azCount: 14, segs: 44 },
    { L: 11.2, azCount: 16, segs: 52 },
    { L: 17.5, azCount: 16, segs: 60 },
  ];

  let seedCounter = 1;
  for (const sh of shells) {
    for (let a = 0; a < sh.azCount; a++) {
      const phi = (a / sh.azCount) * Math.PI * 2 + sh.L * 0.13;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const seed = (seedCounter++ * 17.31) % 100;

      // Theta from near north pole (0.24 rad) to near south pole (PI - 0.24 rad)
      const thMin = Math.asin(Math.sqrt(Math.min(0.95, 1.45 / sh.L)));
      const thMax = Math.PI - thMin;

      let prev = null;
      for (let i = 0; i <= sh.segs; i++) {
        const s = i / sh.segs;
        const th = thMin + (thMax - thMin) * s;
        const st = Math.sin(th);
        const ct = Math.cos(th);
        const r = sh.L * st * st;

        // Slight relativistic magnetospheric sweepback twist in phi at large radii
        const twist = 0.015 * r * Math.sin(th);
        const p2 = phi - twist;
        const x = r * st * Math.cos(p2);
        const y = r * ct;
        const z = r * st * Math.sin(p2);

        if (prev) {
          verts.push(prev[0], prev[1], prev[2], x, y, z);
          meta.push((i - 1) / sh.segs, 0.0, seed, s, 0.0, seed);
        }
        prev = [x, y, z];
      }
    }
  }

  // Open polar field lines flaring out from North & South magnetic caps (light cylinder escape!)
  for (const hemi of [1, -1]) {
    for (let a = 0; a < 12; a++) {
      const phi = (a / 12) * Math.PI * 2;
      const seed = (seedCounter++ * 23.7) % 100;
      let prev = null;
      const segs = 24;
      for (let i = 0; i <= segs; i++) {
        const s = i / segs;
        const r = 1.45 + s * 24.0;
        const flare = 0.12 + Math.pow(s, 1.35) * 0.65;
        const p2 = phi - s * 0.45;
        const x = r * Math.sin(flare) * Math.cos(p2);
        const y = hemi * r * Math.cos(flare);
        const z = r * Math.sin(flare) * Math.sin(p2);
        if (prev) {
          verts.push(prev[0], prev[1], prev[2], x, y, z);
          meta.push((i - 1) / segs, 1.0, seed, s, 1.0, seed);
        }
        prev = [x, y, z];
      }
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const mBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(meta), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, vertexCount: verts.length / 3 };
}

// Twin Relativistic Synchrotron Beam Cones along magnetic +/- Y axis
export function createBeamConesMesh(gl, radialSegs = 48, lengthSegs = 24) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (const hemi of [1, -1]) {
    const baseIdx = positions.length / 3;
    for (let j = 0; j <= lengthSegs; j++) {
      const v = j / lengthSegs; // 0 at magnetic pole -> 1 at outer tip
      const y = hemi * (1.42 + v * 36.0);
      const rad = 0.32 + Math.pow(v, 1.18) * 5.2;
      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const ang = u * Math.PI * 2;
        positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < lengthSegs; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = baseIdx + j * (radialSegs + 1) + i;
        const b = a + radialSegs + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const uBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

  const iBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  return { vao, indexCount: indices.length };
}

// Chandra X-ray Style Pulsar Wind Nebula (PWN) Torus & Synchrotron Particle Ring
export function createWindNebulaParticles(gl, count = 24000) {
  let s = 10540704;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-7, rand()))) * Math.cos(Math.PI * 2 * rand());

  const polar = new Float32Array(count * 4); // (r, angle, y, speed)
  const meta = new Float32Array(count * 3);  // (size, brightness, tint)

  for (let i = 0; i < count; i++) {
    const p = rand();
    let r, y, ang, spd, size, lum, tint;
    ang = rand() * Math.PI * 2;

    if (p < 0.76) {
      // Iconic Crab Pulsar nested equatorial termination shock rings & synchrotron torus!
      const ringChoice = rand();
      const baseR = ringChoice < 0.35 ? 11.5 : (ringChoice < 0.72 ? 17.5 : 23.5);
      r = Math.max(5.5, baseR + gauss() * (ringChoice < 0.35 ? 1.6 : 3.2));
      y = gauss() * (0.9 + (r - 6.0) * 0.14);
      spd = 0.85 / Math.pow(r / 10.0, 1.1);
      size = 1.0 + Math.pow(rand(), 2.6) * 2.8;
      lum = 0.30 + Math.pow(rand(), 2.2) * 1.45;
      tint = ringChoice; // 0 = blazing electric cyan inner shock, 1 = deep violet outer torus
    } else {
      // Polar spin-axis X-ray jet plume (aligned with spin axis +/- Y, like Chandra Crab image!)
      const hemi = rand() < 0.5 ? 1 : -1;
      const h = 4.0 + Math.pow(rand(), 0.85) * 24.0;
      const jetR = 0.5 + h * 0.10 * Math.abs(gauss());
      r = jetR;
      y = hemi * h;
      spd = 1.4;
      size = 1.1 + rand() * 2.2;
      lum = (0.35 + rand() * 1.1) * (1.0 - h / 32.0);
      tint = 0.15;
    }

    polar[i * 4 + 0] = r;
    polar[i * 4 + 1] = ang;
    polar[i * 4 + 2] = y;
    polar[i * 4 + 3] = spd;

    meta[i * 3 + 0] = size;
    meta[i * 3 + 1] = lum;
    meta[i * 3 + 2] = tint;
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, polar, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const mBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mBuf);
  gl.bufferData(gl.ARRAY_BUFFER, meta, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  return { vao, count };
}

// =============================================================================
// Shaders for Neutron Star, Dipole Field Lines, Relativistic Beams, and PWN Torus
// =============================================================================
export const NEUTRON_STAR_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec3 vLocalPos;
out vec3 vWorldPos;
out vec3 vWorldNorm;

void main() {
  vLocalPos = normalize(aPos);
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = normalize(uNormalMat * aNorm);
  gl_Position = uViewProj * wp;
}
`;

export const NEUTRON_STAR_FRAG = `#version 300 es
precision highp float;

in vec3 vLocalPos;
in vec3 vWorldPos;
in vec3 vWorldNorm;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform float uTime;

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

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndv = max(dot(N, V), 0.0);

  // Ultra-hot crystalline iron neutron-star crust + blazing magnetic polar caps (+/- local Y!)
  float crust = noise3(vLocalPos * 10.0 + vec3(uTime * 0.4)) * 0.6 + noise3(vLocalPos * 22.0) * 0.4;
  float polarCap = smoothstep(0.76, 0.96, abs(vLocalPos.y));

  vec3 surfaceCol = mix(vec3(0.55, 0.78, 1.55), vec3(1.45, 1.75, 2.55), crust);
  vec3 capCol = vec3(2.8, 2.6, 3.6);
  vec3 rimCol = vec3(0.45, 0.72, 2.2) * pow(max(1.0 - ndv, 0.0), 2.4) * 1.4;

  vec3 col = mix(surfaceCol, capCol, polarCap) * (0.65 + 0.55 * pow(max(ndv, 1e-4), 0.35)) + rimCol;
  fragColor = vec4(col, 1.0);
}
`;

export const FIELD_LINE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aMeta; // (s, lineType, seed)

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vMeta;

void main() {
  vMeta = aMeta;
  gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
}
`;

export const FIELD_LINE_FRAG = `#version 300 es
precision highp float;

in vec3 vMeta;
out vec4 fragColor;

uniform float uTime;
uniform float uStrength;

void main() {
  if (uStrength <= 0.01) discard;
  float s = clamp(vMeta.x, 0.0, 1.0);
  float isOpen = vMeta.y;
  float seed = vMeta.z;

  // Charged relativistic electron-positron plasma waves racing along magnetic field lines!
  float wave = fract(uTime * (isOpen > 0.5 ? 1.4 : 0.75) + seed * 0.09);
  float pulse = exp(-abs(s - wave) * 10.0) * 1.35;

  float endFade = isOpen > 0.5
    ? smoothstep(0.0, 0.08, s) * smoothstep(1.0, 0.35, s)
    : smoothstep(0.0, 0.06, s) * smoothstep(1.0, 0.94, s);

  vec3 baseCol = isOpen > 0.5
    ? vec3(0.48, 0.88, 1.65)
    : mix(vec3(0.52, 0.34, 1.35), vec3(0.32, 0.78, 1.45), sin(s * 3.14159));

  vec3 col = baseCol * (0.24 + pulse * 0.75) * endFade * uStrength;
  fragColor = vec4(col, 1.0);
}
`;

export const BEAM_CONE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec2 vUv;
out vec3 vWorldPos;
out vec3 vLocalDir;

void main() {
  vUv = aUv;
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalDir = normalize(vec3(aPos.x, 0.0, aPos.z));
  gl_Position = uViewProj * wp;
}
`;

export const BEAM_CONE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vWorldPos;
in vec3 vLocalDir;
out vec4 fragColor;

uniform float uTime;
uniform float uBeamIntensity;

void main() {
  if (uBeamIntensity <= 0.01) discard;
  float u = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);

  // High-energy synchrotron plasma shocks surging outward along the twin lighthouse cones
  float stream1 = 0.65 + 0.35 * sin(v * 26.0 - uTime * 11.0 + u * 6.28318 * 2.0);
  float stream2 = 0.70 + 0.30 * cos(v * 44.0 - uTime * 16.5 - u * 6.28318 * 3.0);
  float baseFade = smoothstep(0.0, 0.05, v);
  float tipFade = pow(1.0 - v, 1.65);

  vec3 innerCol = vec3(1.45, 1.95, 2.85);
  vec3 outerCol = vec3(0.42, 0.68, 1.95);
  vec3 col = mix(outerCol, innerCol, exp(-v * 4.2)) * baseFade * tipFade * stream1 * stream2 * uBeamIntensity * 0.62;

  fragColor = vec4(col, 1.0);
}
`;

export const PWN_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aPolar; // (r, angle, y, speed)
layout(location = 1) in vec3 aMeta;  // (size, lum, tint)

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uViewportHeight;
uniform float uNebulaIntensity;

out vec3 vColor;

void main() {
  float r = aPolar.x;
  float ang = aPolar.y + uTime * aPolar.w * 0.45;
  float y = aPolar.z;

  vec3 wp = vec3(cos(ang) * r, y, sin(ang) * r);
  gl_Position = uViewProj * vec4(wp, 1.0);

  float dist = max(length(wp - uCamPos), 2.0);
  gl_PointSize = clamp((aMeta.x * uViewportHeight * 0.14) / dist, 1.2, 11.0);

  // Chandra X-ray synchrotron palette: electric cyan inner termination shock -> violet-magenta outer PWN!
  vec3 cInner = vec3(0.32, 0.85, 1.55);
  vec3 cOuter = vec3(0.75, 0.32, 1.38);
  vec3 col = mix(cInner, cOuter, aMeta.z);
  vColor = col * aMeta.y * uNebulaIntensity * 0.42;
}
`;

export const PWN_FRAG = `#version 300 es
precision highp float;

in vec3 vColor;
out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 >= 1.0) discard;
  float g = exp(-r2 * 5.2) * smoothstep(1.0, 0.3, sqrt(r2));
  fragColor = vec4(vColor * g, 1.0);
}
`;
