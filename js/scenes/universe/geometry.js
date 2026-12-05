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

  // ---- B. Laniakea Supercluster Galaxies (Organic Feather/Watershed Distribution!) ----
  // Follows the exact iconic Nature 2014 Laniakea watershed architecture:
  // Great Attractor saddle (-30, 10, -10) fed by braided river trunks (Virgo-Centaurus, Pavo-Indus, Southern, Northern)
  const ga = [-30.0, 10.0, -10.0];
  const trunkPaths = [
    // Trunk 0: Milky Way (24,-5,9) -> Virgo (16,4,7) -> Centaurus (-8,13,-2) -> Great Attractor (-30,10,-10)
    [[24, -5, 9], [16, 4, 7], [-6, 13, -1], ga],
    // Trunk 1: Outer Right Pavo-Indus / Local Void flank -> curves gracefully into Centaurus -> GA
    [[34, 4, 14], [18, 6, 8], [-6, 13, -1], ga],
    // Trunk 2: Sweeping Lower-Right Golden Feather Fan -> curves down-left into Norma/Hydra -> GA
    [[22, -26, 4], [2, -22, -2], [-18, -10, -7], ga],
    // Trunk 3: Deep Southern Antlia-Hydra Spine -> rises gracefully into Great Attractor!
    [[-10, -40, 2], [-18, -22, -4], [-25, -4, -8], ga],
    // Trunk 4: Upper Northern Hydra-Centaurus Plume
    [[-24, 40, -14], [-30, 26, -12], [-32, 16, -11], ga],
  ];

  function evalCubic(pts, t) {
    const inv = 1 - t;
    const a = inv * inv * inv;
    const b = 3 * inv * inv * t;
    const c = 3 * inv * t * t;
    const d = t * t * t;
    return [
      a * pts[0][0] + b * pts[1][0] + c * pts[2][0] + d * pts[3][0],
      a * pts[0][1] + b * pts[1][1] + c * pts[2][1] + d * pts[3][1],
      a * pts[0][2] + b * pts[1][2] + c * pts[2][2] + d * pts[3][2],
    ];
  }

  for (let i = 0; i < laniakeaCount; i++) {
    const trIdx = i % trunkPaths.length;
    const t = Math.pow(rand(), 0.85);
    const pt = evalCubic(trunkPaths[trIdx], t);

    // Wide organic watershed halo near outer fringe, tightening into luminous braided trunks near GA
    const spread = (3.2 + 12.0 * (1.0 - t * 0.72)) * (trIdx === 0 ? 0.65 : 1.0);
    const gx = pt[0] + gauss(rand) * spread;
    const gy = pt[1] + gauss(rand) * spread * 0.85;
    const gz = pt[2] + gauss(rand) * spread * 0.65;

    // Warm ivory-gold Laniakea galaxy sparkle (matching the Nature video palette!)
    const warm = 0.55 + 0.45 * t;
    const cr = 1.0;
    const cg = 0.78 + 0.16 * warm;
    const cb = 0.42 + 0.34 * warm;
    const size = 0.75 + Math.pow(rand(), 3.2) * 1.9;
    const lum = 0.38 + Math.pow(rand(), 2.8) * 1.85;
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
// 2. Build 720 Silky Hierarchical Laniakea Watershed Streamlines (Nature 2014 style!)
//    - 540 Warm Golden-White Feather/River Tributaries merging into braided trunks -> Great Attractor
//    - 180 Cool Sapphire-Blue External Diverging Streamlines flowing AWAY to Perseus-Pisces & Shapley!
//    aFlow: (u: 0..1 along stream, seed, type: 0=Laniakea golden feather, 1=MilkyWay-Virgo trunk, 3=External blue diverging)
// -----------------------------------------------------------------------------
export function createLaniakeaFlowLines(gl) {
  const rand = createRng(20140903);
  const ga = [-30.0, 10.0, -10.0]; // Great Attractor convergence saddle

  // 5 major braided river trunks defining Laniakea's organic feather / leaf-vein silhouette!
  const trunks = [
    // 0: Milky Way (24,-5,9) -> Virgo bright knot (16,4,7) -> Centaurus (-6,13,-1) -> Great Attractor
    { pts: [[24, -5, 9], [16, 4, 7], [-6, 13, -1], ga], count: 85,  spread: 7.5,  isHome: true },
    // 1: Right-side Virgo / Southern-Virgo sweeping tributaries merging into trunk 0
    { pts: [[36, 4, 12], [20, 6, 8], [-4, 13, -1], ga], count: 105, spread: 15.0, isHome: false },
    // 2: Iconic Broad Golden Feather Fan sweeping from lower-right/center into Norma spine -> GA
    { pts: [[24, -26, 6], [4, -20, 0], [-16, -6, -6], ga], count: 160, spread: 19.0, isHome: false },
    // 3: Deep Southern Hydra-Antlia curved spine rising gracefully into GA
    { pts: [[-10, -44, 4], [-18, -24, -4], [-25, -4, -8], ga], count: 115, spread: 16.0, isHome: false },
    // 4: Upper Northern Hydra-Centaurus plume curving down into GA
    { pts: [[-22, 44, -14], [-29, 28, -12], [-32, 16, -11], ga], count: 75,  spread: 15.0, isHome: false },
  ];

  function evalCubic(pts, t) {
    const inv = 1 - t;
    const a = inv * inv * inv;
    const b = 3 * inv * inv * t;
    const c = 3 * inv * t * t;
    const d = t * t * t;
    return [
      a * pts[0][0] + b * pts[1][0] + c * pts[2][0] + d * pts[3][0],
      a * pts[0][1] + b * pts[1][1] + c * pts[2][1] + d * pts[3][1],
      a * pts[0][2] + b * pts[1][2] + c * pts[2][2] + d * pts[3][2],
    ];
  }

  const verts = [];
  const flows = [];
  const segs = 34;

  // A. Inside Laniakea: Hierarchical feather/river merging streamlines!
  for (const tr of trunks) {
    for (let s = 0; s < tr.count; s++) {
      // Each tributary starts at a random offset around the outer watershed,
      // then smoothly merges INTO the braided trunk spine as t -> 0.55..1.0!
      const isTightHome = tr.isHome && s < 22;
      const ox = gauss(rand) * (isTightHome ? 1.4 : tr.spread);
      const oy = gauss(rand) * (isTightHome ? 1.4 : tr.spread * 0.92);
      const oz = gauss(rand) * (isTightHome ? 1.2 : tr.spread * 0.65);

      // Stagger start parameter along the watershed so tributaries peel in continuously like feather barbs!
      const tStart = isTightHome ? 0.0 : rand() * 0.42;
      const mergeRate = isTightHome ? 2.8 : (1.55 + rand() * 1.45);
      const seed = rand() * 100.0;
      const typeVal = isTightHome ? 1.0 : 0.0;

      // Slight organic swirl wobble
      const wx = (rand() - 0.5) * 4.5;
      const wy = (rand() - 0.5) * 4.5;
      const wz = (rand() - 0.5) * 3.5;

      let prev = null;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs; // 0..1 along this individual streamline
        const t = tStart + (1.0 - tStart) * u;
        const spine = evalCubic(tr.pts, t);

        // Exponential tributary funneling: starts wide on the watershed rim, braids tightly into the trunk!
        const funnel = Math.pow(1.0 - u, mergeRate);
        const swell = Math.sin(u * Math.PI) * (1.0 - u * 0.65);

        // Keep tiny natural dispersion at GA so lines form a silk ribbon rather than 1 pixel spike
        const gaDisp = u * u * 0.04;
        const px = spine[0] + ox * (funnel + gaDisp) + wx * swell;
        const py = spine[1] + oy * (funnel + gaDisp) + wy * swell;
        const pz = spine[2] + oz * (funnel + gaDisp) + wz * swell;

        if (prev) {
          verts.push(prev[0], prev[1], prev[2], px, py, pz);
          flows.push((i - 1) / segs, seed, typeVal);
          flows.push(u, seed, typeVal);
        }
        prev = [px, py, pz];
      }
    }
  }

  // B. Outside Laniakea Watershed Divide: Cool Ice-Blue Diverging Flows toward Perseus-Pisces & Shapley!
  const externalBasins = [
    { sink: [84, -14, -18], rimCenter: [44, -4, 4],  count: 105 }, // Perseus-Pisces pulling right!
    { sink: [-82, 34, -36], rimCenter: [-54, 24, -16], count: 75 }, // Shapley/Coma pulling upper-left!
  ];

  for (const ext of externalBasins) {
    for (let s = 0; s < ext.count; s++) {
      const sx = ext.rimCenter[0] + gauss(rand) * 14.0;
      const sy = ext.rimCenter[1] + gauss(rand) * 26.0;
      const sz = ext.rimCenter[2] + gauss(rand) * 18.0;

      const midX = (sx + ext.sink[0]) * 0.5 + (rand() - 0.5) * 14;
      const midY = (sy + ext.sink[1]) * 0.5 + (rand() - 0.5) * 16;
      const midZ = (sz + ext.sink[2]) * 0.5 + (rand() - 0.5) * 14;
      const ex = ext.sink[0] + gauss(rand) * 6.0;
      const ey = ext.sink[1] + gauss(rand) * 8.0;
      const ez = ext.sink[2] + gauss(rand) * 6.0;
      const seed = rand() * 100.0;

      let prev = null;
      const extSegs = 22;
      for (let i = 0; i <= extSegs; i++) {
        const u = i / extSegs;
        const inv = 1 - u;
        const px = inv * inv * sx + 2 * inv * u * midX + u * u * ex;
        const py = inv * inv * sy + 2 * inv * u * midY + u * u * ey;
        const pz = inv * inv * sz + 2 * inv * u * midZ + u * u * ez;
        if (prev) {
          verts.push(prev[0], prev[1], prev[2], px, py, pz);
          flows.push((i - 1) / extSegs, seed, 3.0); // type 3.0 = cool sapphire diverging external flow!
          flows.push(u, seed, 3.0);
        }
        prev = [px, py, pz];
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
