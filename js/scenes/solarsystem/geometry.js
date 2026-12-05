// Procedural WebGL2 Geometry Generators for Solar System:
// High-Resolution UV Sphere, Planetary Ring Annulus, Faceted 3D Asteroid, Orbit Line Circle

export function createSphereMesh(gl, latSegs = 64, lonSegs = 96) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let y = 0; y <= latSegs; y++) {
    const v = y / latSegs;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let x = 0; x <= lonSegs; x++) {
      const u = x / lonSegs;
      const theta = u * Math.PI * 2;
      const nx = sinP * Math.cos(theta);
      const ny = cosP;
      const nz = sinP * Math.sin(theta);

      positions.push(nx, ny, nz);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  for (let y = 0; y < latSegs; y++) {
    for (let x = 0; x < lonSegs; x++) {
      const a = y * (lonSegs + 1) + x;
      const b = a + lonSegs + 1;
      indices.push(a, b, a + 1);
      indices.push(b, b + 1, a + 1);
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const normBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, indexCount: indices.length, indexType: gl.UNSIGNED_INT };
}

export function createRingMesh(gl, innerR = 1.0, outerR = 2.0, segs = 128) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);

    positions.push(c * innerR, 0, s * innerR);
    uvs.push(0, t);
    positions.push(c * outerR, 0, s * outerR);
    uvs.push(1, t);
  }

  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2);
    indices.push(k + 1, k + 3, k + 2);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, indexCount: indices.length, indexType: gl.UNSIGNED_SHORT };
}

// Irregular faceted 3D boulder mesh + instanced asteroid belt attributes
export function createAsteroidBeltMesh(gl, maxCount = 3600) {
  // Build low-poly lumpy rock sphere (10x14 displaced smoothly with deterministic lobes)
  const lat = 8, lon = 12;
  const positions = [];
  const normals = [];
  const indices = [];

  function rockDisp(x, y, z) {
    const d1 = Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.9 - x * 1.7) * 0.22;
    const d2 = Math.sin(y * 5.4 - z * 4.1) * 0.11;
    const squash = 1.0 - 0.18 * y * y;
    return (0.92 + d1 + d2) * squash;
  }

  for (let y = 0; y <= lat; y++) {
    const phi = (y / lat) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let x = 0; x <= lon; x++) {
      const th = (x / lon) * Math.PI * 2;
      const nx = sp * Math.cos(th);
      const ny = cp;
      const nz = sp * Math.sin(th);
      const r = rockDisp(nx, ny, nz);
      positions.push(nx * r, ny * r, nz * r);
      normals.push(nx, ny, nz);
    }
  }

  for (let y = 0; y < lat; y++) {
    for (let x = 0; x < lon; x++) {
      const a = y * (lon + 1) + x;
      const b = a + lon + 1;
      indices.push(a, b, a + 1);
      indices.push(b, b + 1, a + 1);
    }
  }

  // Generate deterministic orbital parameters for Main Asteroid Belt + sparse Kuiper Belt
  // Per-instance: aOrbit (radius, initialAngle, angularSpeed, yOffset), aStyle (scale, spinSpeed, tint, beltId)
  const orbitData = new Float32Array(maxCount * 4);
  const styleData = new Float32Array(maxCount * 4);

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < maxCount; i++) {
    const isKuiper = i >= Math.floor(maxCount * 0.78);
    let r, yOff, speed, scale, tint;
    if (!isKuiper) {
      // Main Asteroid Belt between Mars (68) and Jupiter (114): peak around 80..94
      const u = (rand() + rand()) * 0.5; // bell-shaped radial concentration
      r = 74.5 + u * 23.0;
      yOff = (rand() - 0.5) * 6.8 * (0.4 + 0.6 * Math.sin(u * Math.PI));
      speed = 0.145 * Math.pow(84.0 / r, 1.5);
      scale = 0.08 + Math.pow(rand(), 3.8) * 0.42;
      tint = rand(); // 0 = dark carbonaceous C-type, 1 = bright silicaceous S-type
    } else {
      // Outer icy Kuiper Belt beyond Neptune (246)
      const u = rand();
      r = 262.0 + u * 44.0;
      yOff = (rand() - 0.5) * 14.0;
      speed = 0.028 * Math.pow(275.0 / r, 1.5);
      scale = 0.15 + Math.pow(rand(), 3.2) * 0.62;
      tint = 0.7 + 0.3 * rand();
    }

    const angle = rand() * Math.PI * 2;
    orbitData[i * 4 + 0] = r;
    orbitData[i * 4 + 1] = angle;
    orbitData[i * 4 + 2] = speed;
    orbitData[i * 4 + 3] = yOff;

    styleData[i * 4 + 0] = scale;
    styleData[i * 4 + 1] = (rand() - 0.5) * 2.4; // tumble speed
    styleData[i * 4 + 2] = tint;
    styleData[i * 4 + 3] = isKuiper ? 1.0 : 0.0;
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const normBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const orbBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, orbBuf);
  gl.bufferData(gl.ARRAY_BUFFER, orbitData, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(2, 1);

  const styBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, styBuf);
  gl.bufferData(gl.ARRAY_BUFFER, styleData, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(3, 1);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, indexCount: indices.length, maxCount };
}

export function createOrbitCircle(gl, segments = 160) {
  const verts = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    verts[i * 3 + 0] = Math.cos(a);
    verts[i * 3 + 1] = 0;
    verts[i * 3 + 2] = Math.sin(a);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  return { vao, vertexCount: segments + 1 };
}

// 3D Solar Prominence Magnetic Loops & Eruptive Plasma Fire Tongues anchored to the Sun's unit sphere
export function createSolarProminencesMesh(gl) {
  const positions = [];
  const uvs = [];
  const meta = []; // (phaseSeed, loopType: 0=magnetic arch / 1=eruptive fire tongue, intensity)
  const indices = [];

  let seed = 91823;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function pushCrossRibbon(spinePts, halfWidths, phaseSeed, loopType, intensity) {
    const n = spinePts.length;
    // Build two orthogonal ribbons along the 3D curve so every prominence has full 3D volume from ANY angle!
    for (let plane = 0; plane < 2; plane++) {
      const baseIdx = positions.length / 3;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const p = spinePts[i];
        const prev = spinePts[Math.max(0, i - 1)];
        const next = spinePts[Math.min(n - 1, i + 1)];

        // Tangent along arch
        let tx = next[0] - prev[0];
        let ty = next[1] - prev[1];
        let tz = next[2] - prev[2];
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen; ty /= tLen; tz /= tLen;

        // Radial vector out from sun center
        const pLen = Math.hypot(p[0], p[1], p[2]) || 1;
        const rx = p[0] / pLen, ry = p[1] / pLen, rz = p[2] / pLen;

        // Sideways binormal = normalize(cross(tangent, radial))
        let bx = ty * rz - tz * ry;
        let by = tz * rx - tx * rz;
        let bz = tx * ry - ty * rx;
        const bLen = Math.hypot(bx, by, bz);
        if (bLen < 1e-4) {
          bx = 0; by = 1; bz = 0;
        } else {
          bx /= bLen; by /= bLen; bz /= bLen;
        }

        // Normal in arch plane = cross(binormal, tangent)
        const nx = by * tz - bz * ty;
        const ny = bz * tx - bx * tz;
        const nz = bx * ty - by * tx;

        const wx = plane === 0 ? bx : nx;
        const wy = plane === 0 ? by : ny;
        const wz = plane === 0 ? bz : nz;
        const hw = halfWidths[i];

        positions.push(p[0] - wx * hw, p[1] - wy * hw, p[2] - wz * hw);
        uvs.push(u, -1.0);
        meta.push(phaseSeed, loopType, intensity);

        positions.push(p[0] + wx * hw, p[1] + wy * hw, p[2] + wz * hw);
        uvs.push(u, 1.0);
        meta.push(phaseSeed, loopType, intensity);
      }

      for (let i = 0; i < n - 1; i++) {
        const k = baseIdx + i * 2;
        indices.push(k, k + 1, k + 2);
        indices.push(k + 1, k + 3, k + 2);
      }
    }
  }

  // Helper to build a local tangent frame at (lat, lon) on unit sphere
  function sphereFrame(lat, lon) {
    const cl = Math.cos(lat), sl = Math.sin(lat);
    const co = Math.cos(lon), so = Math.sin(lon);
    const up = [cl * co, sl, cl * so];
    const east = [-so, 0, co];
    const north = [-sl * co, cl, -sl * so];
    return { up, east, north };
  }

  // 14 Dramatic Magnetic Prominence Arches (coronal plasma loops anchored in active latitude bands)
  const archCount = 14;
  for (let a = 0; a < archCount; a++) {
    const lon = (a / archCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const hemi = (a % 2 === 0 ? 1 : -1);
    const lat = hemi * (0.14 + rand() * 0.52); // ~8° to 38° solar active belt
    const azimuth = (rand() - 0.5) * 1.4;
    const spanAngle = 0.22 + rand() * 0.28; // angular span between footpoints
    const apexHeight = 0.14 + rand() * 0.26; // height above photosphere in solar radii!
    const thickness = 0.042 + rand() * 0.048;
    const skew = (rand() - 0.5) * 0.28;

    const { up, east, north } = sphereFrame(lat, lon);
    const dirX = east[0] * Math.cos(azimuth) + north[0] * Math.sin(azimuth);
    const dirY = east[1] * Math.cos(azimuth) + north[1] * Math.sin(azimuth);
    const dirZ = east[2] * Math.cos(azimuth) + north[2] * Math.sin(azimuth);

    const perpX = -east[0] * Math.sin(azimuth) + north[0] * Math.cos(azimuth);
    const perpY = -east[1] * Math.sin(azimuth) + north[1] * Math.cos(azimuth);
    const perpZ = -east[2] * Math.sin(azimuth) + north[2] * Math.cos(azimuth);

    const segs = 26;
    const spine = [];
    const widths = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const s = (u - 0.5) * 2.0; // -1 to +1
      const arch = Math.pow(Math.max(0, 1.0 - s * s), 0.72);
      const ang = s * spanAngle * 0.5;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const r = 0.985 + arch * apexHeight;

      // Slight magnetic twist lean sideways at apex
      const twist = arch * skew * 0.12;
      const px = (up[0] * ca + dirX * sa + perpX * twist) * r;
      const py = (up[1] * ca + dirY * sa + perpY * twist) * r;
      const pz = (up[2] * ca + dirZ * sa + perpZ * twist) * r;

      spine.push([px, py, pz]);
      widths.push(thickness * (0.45 + 0.75 * Math.sin(u * Math.PI)));
    }
    pushCrossRibbon(spine, widths, rand() * 100.0, 0.0, 0.75 + rand() * 0.5);
  }

  // 10 Eruptive Fire Tongues / Coronal Plasma Jets whipping outward from the limb
  const jetCount = 10;
  for (let j = 0; j < jetCount; j++) {
    const lon = (j / jetCount) * Math.PI * 2 + 0.25 + (rand() - 0.5) * 0.4;
    const lat = (rand() - 0.5) * 1.15;
    const azimuth = rand() * Math.PI * 2;
    const jetHeight = 0.20 + rand() * 0.30;
    const bend = 0.14 + rand() * 0.22;
    const baseWidth = 0.055 + rand() * 0.045;

    const { up, east, north } = sphereFrame(lat, lon);
    const dirX = east[0] * Math.cos(azimuth) + north[0] * Math.sin(azimuth);
    const dirY = east[1] * Math.cos(azimuth) + north[1] * Math.sin(azimuth);
    const dirZ = east[2] * Math.cos(azimuth) + north[2] * Math.sin(azimuth);

    const segs = 20;
    const spine = [];
    const widths = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const r = 0.985 + u * jetHeight;
      const curve = u * u * bend;
      const whip = Math.sin(u * Math.PI * 1.35) * 0.05;
      const px = up[0] * r + dirX * (curve + whip);
      const py = up[1] * r + dirY * (curve + whip);
      const pz = up[2] * r + dirZ * (curve + whip);
      spine.push([px, py, pz]);
      widths.push(baseWidth * (1.0 - 0.65 * u) * (0.65 + 0.45 * Math.sin(u * Math.PI)));
    }
    pushCrossRibbon(spine, widths, rand() * 100.0, 1.0, 0.8 + rand() * 0.5);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const uvBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

  const metaBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, metaBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(meta), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return { vao, indexCount: indices.length, indexType: gl.UNSIGNED_SHORT };
}
