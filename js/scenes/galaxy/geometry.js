// Astrophysical 3D Milky Way Galaxy Generator:
// - 115,000 HDR Stars (Central Bar, Bulge, 4 Major Spiral Arms + Orion Spur, Disk, Globular Clusters, LMC & SMC)
// - 2,400 Volumetric Gas & H-II Emission Nebula Puffs
// - 1,700 Dark Interstellar Absorbing Dust Lane Filaments

function createRng(seedInit = 20261204) {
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

// Logarithmic spiral arm angle at radius r (in kly) for a given base arm phase
// Milky Way pitch angle ~ 12.5 deg -> k ~ 2.45
function spiralAngle(r, basePhase) {
  return basePhase + Math.log(1.0 + r * 0.24) * 2.55;
}

// Build 115,000+ star buffer attributes for real-time GPU differential rotation & bar/twist morphing:
// aPolar: (radius, baseAngle, yHeight, angularSpeed)
// aStyle: (size, brightness, colorTemp01, kind: 0=disk/arm, 1=bar/bulge, 2=H-II knot, 3=halo/globular/magellanic)
// aExtra: (armPhaseOffset, localOffsetX, localOffsetZ, seed)
export function createGalaxyStarsBuffer(gl, totalStars = 155000) {
  const rand = createRng(13703599);

  const polar = new Float32Array(totalStars * 4);
  const style = new Float32Array(totalStars * 4);
  const extra = new Float32Array(totalStars * 4);

  // 4 major Milky Way arms (Scutum-Centaurus, Perseus, Sagittarius-Carina, Norma-Outer)
  const armBaseAngles = [0.0, Math.PI, Math.PI * 0.52, Math.PI * 1.52];
  const armWeights = [1.0, 1.0, 0.74, 0.74];

  // Feathery star-forming OB clusters / knots anchored along the 4 spiral arms (gives crisp granular texture!)
  const armKnots = [];
  for (let k = 0; k < 220; k++) {
    const aIdx = k % 4;
    const kr = 7.0 + Math.pow(rand(), 0.88) * 43.0;
    const kBase = armBaseAngles[aIdx] + gauss(rand) * 0.10;
    armKnots.push({ r: kr, armBase: kBase, spreadR: 0.8 + rand() * 1.8, spreadA: 0.03 + rand() * 0.065 });
  }

  // Bar orientation angle (~27 deg relative to Sun-Center line)
  const barAngle = 0.42;

  // Globular cluster centers in spherical halo (28 ancient dense golden clusters!)
  const clusters = [];
  for (let c = 0; c < 28; c++) {
    const cr = 12.0 + Math.pow(rand(), 0.75) * 40.0;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2.0 * rand() - 1.0);
    clusters.push({
      x: cr * Math.sin(ph) * Math.cos(th),
      y: cr * Math.cos(ph) * 0.75,
      z: cr * Math.sin(ph) * Math.sin(th),
      rad: 0.65 + rand() * 0.75,
    });
  }

  // LMC & SMC dwarf satellite galaxies in outer southern halo
  const lmc = { x: -41.0, y: -29.0, z: -27.0, rx: 6.2, ry: 2.2, rz: 4.8 };
  const smc = { x: -29.5, y: -36.0, z: -36.5, rx: 3.4, ry: 2.1, rz: 2.8 };

  // Flat dark-matter rotation curve angular velocity: v(r) ~ vMax * (1 - exp(-r/3.5)), omega = v/r
  const omegaAt = (r) => {
    const v = 1.65 * (1.0 - Math.exp(-r / 3.8));
    return v / Math.max(r, 1.2);
  };

  for (let i = 0; i < totalStars; i++) {
    const p = rand();
    let r = 0, angle = 0, y = 0, omega = 0;
    let size = 1.0, lum = 1.0, temp = 0.5, kind = 0.0;
    let armBase = 0.0, offX = 0.0, offZ = 0.0;
    const seed = rand();

    if (p < 0.16) {
      // 1. Central Peanut/X-Shaped Galactic Bulge & Nuclear Star Cluster
      const u = Math.pow(rand(), 1.65);
      r = u * 11.5;
      angle = rand() * Math.PI * 2;
      const bulgeScaleY = 3.2 * Math.exp(-r / 6.5) + 0.65;
      y = gauss(rand) * bulgeScaleY * (0.45 + 0.55 * (1.0 - u));
      omega = omegaAt(r);
      temp = 0.14 + rand() * 0.34; // Warm golden-orange K/G giants
      lum = (0.45 + Math.pow(rand(), 3.2) * 2.2) * (1.45 - 0.6 * u);
      size = 0.75 + Math.pow(rand(), 3.0) * 1.9;
      kind = 1.0;
    } else if (p < 0.28) {
      // 2. Central Galactic Bar (~26 kly long, ~7 kly wide, oriented at barAngle)
      const along = gauss(rand) * 6.8;
      const across = gauss(rand) * (2.1 * Math.exp(-Math.abs(along) / 14.0) + 0.65);
      const ca = Math.cos(barAngle), sa = Math.sin(barAngle);
      const bx = along * ca - across * sa;
      const bz = along * sa + across * ca;
      r = Math.hypot(bx, bz);
      angle = Math.atan2(bz, bx);
      y = gauss(rand) * (1.55 * Math.exp(-r / 11.0) + 0.35);
      omega = omegaAt(Math.max(r, 4.0)) * 0.75; // Rigid-ish bar pattern rotation
      temp = 0.18 + rand() * 0.36;
      lum = 0.38 + Math.pow(rand(), 3.4) * 2.0;
      size = 0.72 + Math.pow(rand(), 3.2) * 1.8;
      kind = 1.0;
      offX = along;
      offZ = across;
    } else if (p < 0.80) {
      // 3. Four Major Logarithmic Spiral Arms + Feathery OB Star Clusters + Orion-Cygnus Local Spur!
      const isOrion = rand() < 0.085;
      if (isOrion) {
        r = 21.0 + rand() * 11.0;
        const t = (r - 21.0) / 11.0;
        const spAngle = 0.56 + t * 0.52 + gauss(rand) * 0.085;
        angle = spAngle;
        armBase = spAngle - Math.log(1.0 + r * 0.24) * 2.55;
      } else if (rand() < 0.34) {
        // Dense granular star-forming cluster knot along spiral arm (breaks up smooth bands into crisp feathers!)
        const kn = armKnots[Math.floor(rand() * armKnots.length)];
        r = Math.max(5.5, kn.r + gauss(rand) * kn.spreadR);
        armBase = kn.armBase + gauss(rand) * kn.spreadA;
        angle = spiralAngle(r, armBase);
      } else {
        let pick = rand() * (armWeights[0] + armWeights[1] + armWeights[2] + armWeights[3]);
        let armIdx = 0;
        for (let a = 0; a < 4; a++) {
          pick -= armWeights[a];
          if (pick <= 0) { armIdx = a; break; }
        }
        r = 6.2 + Math.pow(rand(), 0.88) * 45.8;
        // Tighter, crisper arm concentration so spiral arms read as gleaming rivers of individual stars!
        const spread = (0.095 + 0.145 * (r / 52.0)) * (armIdx < 2 ? 0.90 : 1.12);
        const scatter = gauss(rand) * spread;
        armBase = armBaseAngles[armIdx] + scatter;
        angle = spiralAngle(r, armBase);
      }

      const diskH = 0.36 + 0.013 * r;
      y = gauss(rand) * diskH;
      omega = omegaAt(r);

      const starType = rand();
      if (starType < 0.009) {
        // Exquisite rosy-magenta H-II ionized hydrogen star-forming knot
        kind = 2.0;
        temp = 0.95;
        lum = 0.95 + rand() * 1.55;
        size = 1.6 + rand() * 2.1;
      } else if (starType < 0.52) {
        // Crisp glittering blue-white O/B/A spiral arm stars
        temp = 0.64 + rand() * 0.36;
        lum = 0.56 + Math.pow(rand(), 2.6) * 3.8;
        size = 0.58 + Math.pow(rand(), 2.8) * 1.75;
      } else {
        // Warm ivory/gold F/G/K disk stars
        temp = 0.24 + rand() * 0.48;
        lum = 0.34 + Math.pow(rand(), 3.0) * 2.1;
        size = 0.50 + Math.pow(rand(), 3.0) * 1.35;
      }
    } else if (p < 0.92) {
      // 4. Diffuse Exponential Thick Disk (fills inter-arm regions organically)
      r = Math.pow(rand(), 0.72) * 53.0;
      angle = rand() * Math.PI * 2;
      y = gauss(rand) * (1.25 + 0.025 * r);
      omega = omegaAt(r);
      temp = 0.20 + rand() * 0.50;
      lum = 0.16 + Math.pow(rand(), 3.8) * 1.4;
      size = 0.58 + Math.pow(rand(), 3.4) * 1.4;
      kind = 0.0;
      armBase = angle - Math.log(1.0 + r * 0.24) * 2.55;
    } else if (p < 0.96) {
      // 5. Spherical Galactic Halo + 28 Ancient Globular Clusters
      kind = 3.0;
      if (rand() < 0.68) {
        // Dense globular cluster star
        const cl = clusters[Math.floor(rand() * clusters.length)];
        const cr = Math.pow(rand(), 1.8) * cl.rad;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2.0 * rand() - 1.0);
        offX = cl.x + cr * Math.sin(ph) * Math.cos(th);
        y = cl.y + cr * Math.cos(ph);
        offZ = cl.z + cr * Math.sin(ph) * Math.sin(th);
        temp = 0.18 + rand() * 0.30; // Ancient golden-amber cluster stars
        lum = 0.55 + Math.pow(rand(), 2.2) * 2.4;
        size = 0.68 + rand() * 1.1;
      } else {
        // Sparse halo field star
        const hr = 10.0 + Math.pow(rand(), 0.7) * 58.0;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2.0 * rand() - 1.0);
        offX = hr * Math.sin(ph) * Math.cos(th);
        y = hr * Math.cos(ph) * 0.78;
        offZ = hr * Math.sin(ph) * Math.sin(th);
        temp = 0.25 + rand() * 0.45;
        lum = 0.20 + Math.pow(rand(), 3.0) * 1.2;
        size = 0.65 + rand() * 1.0;
      }
      r = Math.hypot(offX, offZ);
      angle = Math.atan2(offZ, offX);
      omega = 0.008;
    } else {
      // 6. Large & Small Magellanic Clouds (Dwarf Satellite Galaxies in Southern Halo!)
      kind = 3.0;
      const isLmc = rand() < 0.72;
      const sat = isLmc ? lmc : smc;
      const lx = gauss(rand) * sat.rx * 0.55;
      const ly = gauss(rand) * sat.ry * 0.55;
      const lz = gauss(rand) * sat.rz * 0.55;
      // Add subtle irregular bar/clumping to LMC
      const tilt = isLmc ? 0.55 : -0.35;
      offX = sat.x + lx * Math.cos(tilt) - lz * Math.sin(tilt);
      y = sat.y + ly;
      offZ = sat.z + lx * Math.sin(tilt) + lz * Math.cos(tilt);
      r = Math.hypot(offX, offZ);
      angle = Math.atan2(offZ, offX);
      omega = 0.004;
      // Rich blue-white dwarf galaxy + Tarantula-Nebula pink H-II bursts in LMC!
      if (isLmc && rand() < 0.07) {
        kind = 3.5; // Special H-II knot inside halo satellite
        temp = 0.95;
        lum = 1.4 + rand() * 1.8;
        size = 1.8 + rand() * 2.2;
      } else {
        temp = 0.52 + rand() * 0.45;
        lum = 0.34 + Math.pow(rand(), 2.6) * 2.0;
        size = 0.72 + Math.pow(rand(), 2.8) * 1.6;
      }
    }

    polar[i * 4 + 0] = r;
    polar[i * 4 + 1] = angle;
    polar[i * 4 + 2] = y;
    polar[i * 4 + 3] = omega;

    style[i * 4 + 0] = size;
    style[i * 4 + 1] = lum;
    style[i * 4 + 2] = temp;
    style[i * 4 + 3] = kind;

    extra[i * 4 + 0] = armBase;
    extra[i * 4 + 1] = offX;
    extra[i * 4 + 2] = offZ;
    extra[i * 4 + 3] = seed;
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, polar, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const sBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sBuf);
  gl.bufferData(gl.ARRAY_BUFFER, style, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

  const eBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, eBuf);
  gl.bufferData(gl.ARRAY_BUFFER, extra, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return { vao, count: totalStars };
}

// Build Volumetric Nebula Gas Puffs + Dark Interstellar Dust Lane Clouds (Instanced Billboards)
// mode: 'nebula' (additive glowing gas & H-II clouds) | 'dust' (dark absorbing equatorial/arm dust lanes)
export function createGalaxyCloudsMesh(gl, count, mode) {
  const rand = createRng(mode === 'dust' ? 8842107 : 5519321);
  const armBaseAngles = [0.0, Math.PI, Math.PI * 0.52, Math.PI * 1.52];
  const barAngle = 0.42;

  const omegaAt = (r) => (1.65 * (1.0 - Math.exp(-r / 3.8))) / Math.max(r, 1.4);

  const polar = new Float32Array(count * 4); // (r, angle, y, omega)
  const meta = new Float32Array(count * 4);  // (size, opacity, tintType, seed)
  const extra = new Float32Array(count * 4); // (armBase, offX, offZ, kind)

  for (let i = 0; i < count; i++) {
    let r, angle, y, size, opacity, tintType, armBase = 0, offX = 0, offZ = 0, kind = 0;
    const seed = rand() * 100.0;

    if (mode === 'dust') {
      // Finer, sharper dark carbonaceous dust veins hugging the inner shock edge of each spiral arm!
      const armIdx = i % 4;
      r = 5.2 + Math.pow(rand(), 0.92) * 42.5;
      armBase = armBaseAngles[armIdx] - 0.09 + gauss(rand) * 0.10;
      angle = spiralAngle(r, armBase);
      y = gauss(rand) * (0.30 + 0.007 * r);
      size = 1.6 + rand() * 2.8 * (0.65 + 0.50 * (r / 48.0));
      opacity = (0.24 + rand() * 0.32) * (1.0 - 0.35 * (r / 50.0));
      tintType = rand();
      kind = 0.0;
    } else {
      const p = rand();
      if (p < 0.26) {
        // Golden glowing central Galactic Bulge & Bar unresolved starlight sheen
        const along = gauss(rand) * 6.0;
        const across = gauss(rand) * 2.4;
        const ca = Math.cos(barAngle), sa = Math.sin(barAngle);
        const bx = along * ca - across * sa;
        const bz = along * sa + across * ca;
        r = Math.hypot(bx, bz);
        angle = Math.atan2(bz, bx);
        y = gauss(rand) * (1.5 * Math.exp(-r / 9.5) + 0.32);
        size = 3.2 + rand() * 4.2;
        opacity = (0.11 + rand() * 0.11) * Math.exp(-r / 15.0);
        tintType = 0.0;
        kind = 1.0;
        offX = along;
        offZ = across;
      } else if (p < 0.94) {
        // Compact fine unresolved starlight sheen & crisp H-II knots (ZERO foggy cotton blobs!)
        const armIdx = Math.floor(rand() * 4);
        r = 6.8 + Math.pow(rand(), 0.90) * 43.0;
        armBase = armBaseAngles[armIdx] + gauss(rand) * 0.12;
        angle = spiralAngle(r, armBase);
        y = gauss(rand) * (0.42 + 0.010 * r);
        const isHII = rand() < 0.28;
        size = isHII ? (1.1 + rand() * 1.9) : (1.9 + rand() * 2.6);
        opacity = isHII ? (0.12 + rand() * 0.14) : (0.032 + rand() * 0.042);
        tintType = isHII ? 2.0 : 1.0;
        kind = 0.0;
      } else {
        // Subtle glowing nebular glow inside LMC & SMC Magellanic Clouds!
        const isLmc = rand() < 0.72;
        const cx = isLmc ? -41.0 : -29.5;
        const cy = isLmc ? -29.0 : -36.0;
        const cz = isLmc ? -27.0 : -36.5;
        const spread = isLmc ? 3.2 : 1.8;
        offX = cx + gauss(rand) * spread;
        y = cy + gauss(rand) * (spread * 0.45);
        offZ = cz + gauss(rand) * spread;
        r = Math.hypot(offX, offZ);
        angle = Math.atan2(offZ, offX);
        size = 3.2 + rand() * 4.5;
        opacity = 0.09 + rand() * 0.09;
        tintType = rand() < 0.25 ? 2.0 : 1.0;
        kind = 3.0;
      }
    }

    polar[i * 4 + 0] = r;
    polar[i * 4 + 1] = angle;
    polar[i * 4 + 2] = y;
    polar[i * 4 + 3] = kind > 2.5 ? 0.004 : omegaAt(r);

    meta[i * 4 + 0] = size;
    meta[i * 4 + 1] = opacity;
    meta[i * 4 + 2] = tintType;
    meta[i * 4 + 3] = seed;

    extra[i * 4 + 0] = armBase;
    extra[i * 4 + 1] = offX;
    extra[i * 4 + 2] = offZ;
    extra[i * 4 + 3] = kind;
  }

  // Unit billboard quad vertices
  const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const qBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
  gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, polar, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);

  const mBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mBuf);
  gl.bufferData(gl.ARRAY_BUFFER, meta, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(2, 1);

  const eBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, eBuf);
  gl.bufferData(gl.ARRAY_BUFFER, extra, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(3, 1);

  gl.bindVertexArray(null);
  return { vao, count };
}
