// Multi-Scale Observable Universe Procedural Generator:
// 1. Famous 3D Galaxies (Milky Way, Andromeda M31, Triangulum M33, M51, Sombrero M104, M101, Centaurus A, M87)
// 2. Laniakea Supercluster + 3D Gravitational Watershed Flow Streamlines converging to the Great Attractor
// 3. 115,000-Galaxy 3D Voronoi Cosmic Web (Voids, Sheets, Filaments, Supercluster Hubs, Sloan Great Wall)
// 4. Translucent 3D Dark Matter Cosmic Web Filament Strands

import { FAMOUS_GALAXIES } from './data.js';

function createRng(seedInit = 13800000) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gauss(rand) {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(Math.PI * 2 * u2);
}

// Rotate point (x,y,z) by Euler angles (rx, ry, rz)
function rotateXYZ(x, y, z, rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  let x2 = x * cy + z1 * sy;
  let z2 = -x * sy + z1 * cy;
  let x3 = x2 * cz - y1 * sz;
  let y3 = x2 * sz + y1 * cz;
  return [x3, y3, z2];
}

// -----------------------------------------------------------------------------
// 1. Generate All Famous 3D Galaxies (~20,000 detailed stars) +
//    110,000 Cosmic Web Galaxies (Laniakea, Virgo, Shapley, Sloan Great Wall, 3D Voronoi Filaments)
//    Attributes: aPos(3), aColor(3), aMeta(size, brightness, layerKind: 0=famous, 1=laniakea, 2=cosmicWeb)
// -----------------------------------------------------------------------------
export function createCosmicWebPoints(gl) {
  const rand = createRng(93000465);

  const famousTotal = FAMOUS_GALAXIES.reduce((acc, g) => acc + g.stars, 0);
  const laniakeaCount = 18000;
  const wallCount = 12000;
  const webCount = 92000;
  const total = famousTotal + laniakeaCount + wallCount + webCount;

  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const meta = new Float32Array(total * 3); // (size, lum, kind)

  let idx = 0;
  function pushPoint(x, y, z, r, g, b, size, lum, kind) {
    if (idx >= total) return;
    positions[idx * 3 + 0] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;
    colors[idx * 3 + 0] = r;
    colors[idx * 3 + 1] = g;
    colors[idx * 3 + 2] = b;
    meta[idx * 3 + 0] = size;
    meta[idx * 3 + 1] = lum;
    meta[idx * 3 + 2] = kind;
    idx++;
  }

  // ---- A. Famous 3D Individual Galaxies (Local Group & Nearby Virgo Universe) ----
  for (const gal of FAMOUS_GALAXIES) {
    const [gx, gy, gz] = gal.pos;
    const [rx, ry, rz] = gal.tilt;
    const R = gal.radius;

    for (let i = 0; i < gal.stars; i++) {
      const u = rand();
      let lx = 0, ly = 0, lz = 0;
      let col = gal.armCol;
      let lum = 0.8 + Math.pow(rand(), 2.8) * 2.2;
      let size = 0.65 + Math.pow(rand(), 2.6) * 1.4;

      if (gal.type === 'elliptical') {
        const rr = Math.pow(rand(), 1.85) * R;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2 * rand() - 1);
        lx = rr * Math.sin(ph) * Math.cos(th);
        ly = rr * Math.cos(ph) * 0.72;
        lz = rr * Math.sin(ph) * Math.sin(th) * 0.88;
        col = rr < R * 0.35 ? gal.coreCol : gal.armCol;
        lum *= (1.4 - 0.7 * (rr / R));
      } else if (gal.type === 'sombrero') {
        if (u < 0.48) {
          // Huge glowing golden spheroidal bulge
          const rr = Math.pow(rand(), 1.7) * R * 0.58;
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(2 * rand() - 1);
          lx = rr * Math.sin(ph) * Math.cos(th);
          ly = rr * Math.cos(ph) * 0.62;
          lz = rr * Math.sin(ph) * Math.sin(th);
          col = gal.coreCol;
        } else {
          // Crisp bright outer ring disk
          const rr = R * (0.45 + 0.55 * Math.pow(rand(), 0.7));
          const th = rand() * Math.PI * 2;
          lx = Math.cos(th) * rr;
          lz = Math.sin(th) * rr;
          ly = gauss(rand) * R * 0.035;
          col = gal.armCol;
        }
      } else {
        // Spiral / Barred-Spiral / Whirlpool
        if (u < 0.24) {
          // Bulge / Bar
          const rr = Math.pow(rand(), 1.6) * R * 0.32;
          const th = rand() * Math.PI * 2;
          lx = Math.cos(th) * rr * (gal.type === 'barred' ? 1.45 : 1.0);
          lz = Math.sin(th) * rr * (gal.type === 'barred' ? 0.55 : 1.0);
          ly = gauss(rand) * R * 0.08;
          col = gal.coreCol;
          lum *= 1.35;
        } else {
          const arms = gal.type === 'whirlpool' ? 2 : (gal.type === 'barred' ? 4 : 2);
          const armIdx = Math.floor(rand() * arms);
          const rr = R * (0.18 + 0.82 * Math.pow(rand(), 0.85));
          const twist = gal.type === 'whirlpool' ? 3.8 : 2.9;
          const ang = (armIdx * Math.PI * 2) / arms + Math.log(1 + rr * 2.2) * twist + gauss(rand) * 0.24;
          lx = Math.cos(ang) * rr;
          lz = Math.sin(ang) * rr;
          ly = gauss(rand) * R * 0.032;
          col = rand() < 0.08 ? [1.0, 0.42, 0.65] : gal.armCol;
        }
      }

      const [wx, wy, wz] = rotateXYZ(lx, ly, lz, rx, ry, rz);
      pushPoint(gx + wx, gy + wy, gz + wz, col[0], col[1], col[2], size, lum, 0.0);
    }
  }

  // ---- B. Laniakea Supercluster Galaxies (Converging Tributary Filaments into Great Attractor!) ----
  const ga = [-32.0, -8.0, -22.0]; // Great Attractor hub
  const laniakeaLobes = [
    { start: [24.0, 9.5, 19.0],    weight: 0.30, spread: 8.5,  col: [0.65, 0.84, 1.0] },  // Virgo Supercluster lobe
    { start: [0.0, 0.0, 0.0],      weight: 0.14, spread: 6.5,  col: [0.55, 0.85, 1.0] },  // Local Group / Milky Way filament
    { start: [-18.0, -5.0, -14.0], weight: 0.22, spread: 9.0,  col: [1.0, 0.84, 0.56] },  // Hydra-Centaurus core
    { start: [-46.0, -18.0, 14.0], weight: 0.18, spread: 10.5, col: [0.78, 0.72, 1.0] },  // Pavo-Indus lobe
    { start: [14.0, -24.0, -28.0], weight: 0.16, spread: 10.0, col: [0.68, 0.80, 1.0] },  // Southern Supercluster lobe
  ];

  for (let i = 0; i < laniakeaCount; i++) {
    let pick = rand();
    let lobe = laniakeaLobes[0];
    for (const lb of laniakeaLobes) {
      pick -= lb.weight;
      if (pick <= 0) { lobe = lb; break; }
    }
    const t = Math.pow(rand(), 0.82); // Denser near the Great Attractor basin!
    const [sx, sy, sz] = lobe.start;
    // Gentle curved cosmic tributary path toward Great Attractor
    const arc = Math.sin(t * Math.PI);
    const px = sx + (ga[0] - sx) * t + arc * 4.5 * Math.sin(sx * 0.1);
    const py = sy + (ga[1] - sy) * t + arc * 3.5;
    const pz = sz + (ga[2] - sz) * t + arc * 4.5 * Math.cos(sz * 0.1);

    const sp = lobe.spread * (0.45 + 0.75 * (1.0 - t * 0.5));
    const gx = px + gauss(rand) * sp;
    const gy = py + gauss(rand) * sp * 0.65;
    const gz = pz + gauss(rand) * sp;

    const hot = Math.pow(t, 1.8);
    const cr = lobe.col[0] * (1 - hot * 0.35) + 1.0 * hot * 0.45;
    const cg = lobe.col[1] * (1 - hot * 0.25) + 0.78 * hot * 0.35;
    const cb = lobe.col[2] * (1 - hot * 0.45) + 0.42 * hot * 0.20;
    const size = 1.0 + Math.pow(rand(), 3.0) * 2.4;
    const lum = 0.55 + Math.pow(rand(), 2.6) * 2.2;
    pushPoint(gx, gy, gz, cr, cg, cb, size, lum, 1.0);
  }

  // ---- C. Major Named Neighboring Superclusters & Sloan Great Wall ----
  const namedHubs = [
    { pos: [-82, -14, -52], rx: 24, ry: 15, rz: 20, count: 3800, col: [1.0, 0.76, 0.46] }, // Shapley Supercluster
    { pos: [86, -12, -58],  rx: 28, ry: 12, rz: 18, count: 3200, col: [0.68, 0.78, 1.0] }, // Perseus-Pisces Supercluster
    { pos: [48, 38, 42],    rx: 18, ry: 14, rz: 16, count: 1600, col: [1.0, 0.84, 0.58] }, // Coma Supercluster
  ];
  for (const h of namedHubs) {
    for (let i = 0; i < h.count; i++) {
      const gx = h.pos[0] + gauss(rand) * h.rx * 0.55;
      const gy = h.pos[1] + gauss(rand) * h.ry * 0.55;
      const gz = h.pos[2] + gauss(rand) * h.rz * 0.55;
      pushPoint(gx, gy, gz, h.col[0], h.col[1], h.col[2], 1.1 + rand() * 2.0, 0.55 + Math.pow(rand(), 2.4) * 2.4, 2.0);
    }
  }
  // Sloan Great Wall (massive 1.38 billion ly sweeping filamentary arch!)
  const sloanCount = wallCount - 8600;
  for (let i = 0; i < sloanCount; i++) {
    const t = rand();
    const wx = 32 + t * 120 + Math.sin(t * Math.PI * 1.5) * 18;
    const wy = 36 + Math.sin(t * Math.PI) * 32 + gauss(rand) * 6.5;
    const wz = 28 + t * 76 + Math.cos(t * Math.PI * 2.0) * 14;
    pushPoint(
      wx + gauss(rand) * 7.5,
      wy,
      wz + gauss(rand) * 7.5,
      1.0, 0.82, 0.54,
      1.15 + rand() * 2.2,
      0.65 + Math.pow(rand(), 2.2) * 2.5,
      2.0
    );
  }

  // ---- D. 3D Voronoi Cosmic Web (93 Billion Light-Year Observable Sphere, R_obs = 450) ----
  // Generate 58 Void Centers inside R = 440 (explicitly placing Boötes Void at [72, 26, -68]!)
  const voids = [
    { x: 72, y: 26, z: -68, rBias: 1.25 }, // Famous Boötes Void!
  ];
  for (let v = 0; v < 57; v++) {
    const u = Math.cbrt(rand());
    const vr = 58 + u * 392;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    voids.push({
      x: vr * Math.sin(ph) * Math.cos(th),
      y: vr * Math.cos(ph),
      z: vr * Math.sin(ph) * Math.sin(th),
      rBias: 0.85 + rand() * 0.35,
    });
  }

  // Helper: evaluate closest 3 void centers and push particle strongly onto Voronoi filament ridges!
  const bootes = voids[0];
  const filamentNodes = [];

  for (let i = 0; i < webCount; i++) {
    // Sample inside Observable Universe sphere (r from 52 to 448)
    const u = Math.cbrt(0.002 + rand() * 0.998);
    const rad = 48 + u * 400;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    let px = rad * Math.sin(ph) * Math.cos(th);
    let py = rad * Math.cos(ph);
    let pz = rad * Math.sin(ph) * Math.sin(th);

    // Perform 3 quick Voronoi void-repulsion iterations so points snap onto crisp 1D Cosmic Filaments & 2D Walls!
    let d1 = 1e9, d2 = 1e9, d3 = 1e9;
    let i1 = 0, i2 = 1;
    for (let iter = 0; iter < 3; iter++) {
      d1 = 1e9; d2 = 1e9; d3 = 1e9;
      i1 = 0; i2 = 1;
      for (let v = 0; v < voids.length; v++) {
        const vd = voids[v];
        const dx = px - vd.x, dy = py - vd.y, dz = pz - vd.z;
        const dist = Math.hypot(dx, dy, dz) / vd.rBias;
        if (dist < d1) {
          d3 = d2; d2 = d1; i2 = i1;
          d1 = dist; i1 = v;
        } else if (dist < d2) {
          d3 = d2; d2 = dist; i2 = v;
        } else if (dist < d3) {
          d3 = dist;
        }
      }
      // Push outward from nearest void center toward the Voronoi bisecting wall/filament!
      const v1 = voids[i1];
      const push = (d2 - d1) * 0.44;
      const vx = px - v1.x, vy = py - v1.y, vz = pz - v1.z;
      const vLen = Math.hypot(vx, vy, vz) || 1;
      px += (vx / vLen) * push;
      py += (vy / vLen) * push;
      pz += (vz / vLen) * push;
    }

    // Keep Boötes Void dramatically empty!
    const distBootes = Math.hypot(px - bootes.x, py - bootes.y, pz - bootes.z);
    if (distBootes < 34.0) {
      const s = 36.0 / Math.max(distBootes, 1.0);
      px = bootes.x + (px - bootes.x) * s;
      py = bootes.y + (py - bootes.y) * s;
      pz = bootes.z + (pz - bootes.z) * s;
    }

    // Clamp cleanly inside CMB horizon sphere (r <= 448)
    const rFinal = Math.hypot(px, py, pz);
    if (rFinal > 448) {
      const sc = 448 / rFinal;
      px *= sc; py *= sc; pz *= sc;
    }

    // Classify node density: points where d1 ~ d2 ~ d3 sit directly on blazing 1D filaments & supercluster hubs!
    const filamentScore = Math.max(0, 1.0 - (d3 - d1) / 38.0);
    const isHub = filamentScore > 0.72;

    if (isHub && filamentNodes.length < 420 && rand() < 0.04) {
      filamentNodes.push([px, py, pz]);
    }

    // Cosmic Web Millennium/Illustris palette:
    // Deep violet-indigo outer filaments -> electric cyan-blue walls -> blazing golden-white supercluster hubs!
    let cr, cg, cb;
    if (isHub) {
      cr = 1.0; cg = 0.84; cb = 0.56;
    } else if (filamentScore > 0.35) {
      const f = (filamentScore - 0.35) / 0.37;
      cr = 0.48 + 0.48 * f;
      cg = 0.52 + 0.32 * f;
      cb = 0.98 - 0.25 * f;
    } else {
      cr = 0.34; cg = 0.36; cb = 0.86;
    }

    // Slight radial fade right near the CMB edge
    const edgeFade = rFinal > 410 ? Math.max(0.2, 1.0 - (rFinal - 410) / 42) : 1.0;
    const size = (0.95 + Math.pow(rand(), 2.8) * 2.6) * (0.85 + 0.65 * filamentScore);
    const lum = (0.28 + Math.pow(rand(), 2.4) * 1.9) * (0.6 + 1.15 * filamentScore) * edgeFade;

    pushPoint(px, py, pz, cr, cg, cb, size, lum, 2.0);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const cBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cBuf);
  gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  const mBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mBuf);
  gl.bufferData(gl.ARRAY_BUFFER, meta, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, count: idx, filamentNodes };
}

// -----------------------------------------------------------------------------
// 2. Build 320 Animated 3D Laniakea Gravitational Flow Streamlines (Nature 2014 style!)
//    Each segment vertex stores: aPos(3), aFlow(u: 0..1 along flow -> GA, seed, isMilkyWayStream)
// -----------------------------------------------------------------------------
export function createLaniakeaFlowLines(gl) {
  const rand = createRng(20140903);
  const ga = [-32.0, -8.0, -22.0]; // Great Attractor convergence point
  const streamCount = 320;
  const segs = 22;

  const verts = [];
  const flows = [];

  for (let s = 0; s < streamCount; s++) {
    const isHomeStream = s < 14; // Highlight golden-cyan streams flowing right through Milky Way & Virgo!
    let sx, sy, sz;
    if (isHomeStream) {
      sx = (s < 7 ? 0.0 : 24.0) + gauss(rand) * 6.0;
      sy = (s < 7 ? 0.0 : 9.5) + gauss(rand) * 5.0;
      sz = (s < 7 ? 0.0 : 19.0) + gauss(rand) * 6.0;
    } else {
      const rad = 26 + Math.pow(rand(), 0.72) * 58;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      // Slightly flattened ellipsoid watershed centered around Laniakea
      sx = -14 + rad * Math.sin(ph) * Math.cos(th);
      sy = -4 + rad * Math.cos(ph) * 0.62;
      sz = -8 + rad * Math.sin(ph) * Math.sin(th);
    }

    // Swirl control point for graceful organic river-tributary curvature
    const midX = (sx + ga[0]) * 0.5 + (rand() - 0.5) * 20;
    const midY = (sy + ga[1]) * 0.5 + (rand() - 0.5) * 14;
    const midZ = (sz + ga[2]) * 0.5 + (rand() - 0.5) * 20;
    const seed = rand() * 100.0;

    // Subtle basin scatter at Great Attractor so 320 tributaries form a luminous hub rather than 1 singular pixel
    const gaX = ga[0] + gauss(rand) * 2.4;
    const gaY = ga[1] + gauss(rand) * 1.8;
    const gaZ = ga[2] + gauss(rand) * 2.4;

    let prev = null;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const inv = 1 - t;
      // Quadratic Bezier tributary curve from watershed edge into Great Attractor
      const px = inv * inv * sx + 2 * inv * t * midX + t * t * gaX;
      const py = inv * inv * sy + 2 * inv * t * midY + t * t * gaY;
      const pz = inv * inv * sz + 2 * inv * t * midZ + t * t * gaZ;

      if (prev) {
        verts.push(prev[0], prev[1], prev[2], px, py, pz);
        flows.push((i - 1) / segs, seed, isHomeStream ? 1.0 : 0.0);
        flows.push(t, seed, isHomeStream ? 1.0 : 0.0);
      }
      prev = [px, py, pz];
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const fBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flows), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, vertexCount: verts.length / 3 };
}

// -----------------------------------------------------------------------------
// 3. Build Luminous 3D Dark Matter Cosmic Web Filament Strands connecting Supercluster Nodes
// -----------------------------------------------------------------------------
export function createDarkMatterWebLines(gl, nodes) {
  const verts = [];
  const flows = [];

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    // Connect each supercluster hub to its 3 closest neighbors within 105 units
    const dists = [];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d > 18 && d < 108) {
        dists.push({ j, d });
      }
    }
    dists.sort((x, y) => x.d - y.d);
    const links = Math.min(3, dists.length);
    for (let k = 0; k < links; k++) {
      const b = nodes[dists[k].j];
      verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      const seed = (i * 13.7 + k * 7.1) % 100;
      flows.push(0.0, seed, 2.0);
      flows.push(1.0, seed, 2.0);
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const fBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flows), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, vertexCount: verts.length / 3 };
}
