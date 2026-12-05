// Lightweight 3D Math Utilities (Vec3 & Mat4, column-major for WebGL2)

export function vec3(x = 0, y = 0, z = 0) {
  return new Float32Array([x, y, z]);
}

export function v3Sub(out, a, b) {
  out[0] = a[0] - b[0];
  out[1] = a[1] - b[1];
  out[2] = a[2] - b[2];
  return out;
}

export function v3Add(out, a, b) {
  out[0] = a[0] + b[0];
  out[1] = a[1] + b[1];
  out[2] = a[2] + b[2];
  return out;
}

export function v3Scale(out, a, s) {
  out[0] = a[0] * s;
  out[1] = a[1] * s;
  out[2] = a[2] * s;
  return out;
}

export function v3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(out, a, b) {
  const ax = a[0], ay = a[1], az = a[2];
  const bx = b[0], by = b[1], bz = b[2];
  out[0] = ay * bz - az * by;
  out[1] = az * bx - ax * bz;
  out[2] = ax * by - ay * bx;
  return out;
}

export function v3Length(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

export function v3Normalize(out, a) {
  const len = Math.hypot(a[0], a[1], a[2]);
  if (len > 1e-6) {
    const inv = 1 / len;
    out[0] = a[0] * inv;
    out[1] = a[1] * inv;
    out[2] = a[2] * inv;
  } else {
    out[0] = 0; out[1] = 0; out[2] = 0;
  }
  return out;
}

export function mat4Identity(out = new Float32Array(16)) {
  out.fill(0);
  out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
  return out;
}

export function mat4Perspective(out, fovYRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovYRad * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / Math.max(aspect, 1e-4);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = (2 * far * near) * nf;
  return out;
}

export function mat4LookAt(out, eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz);
  if (len < 1e-6) { zz = 1; len = 1; }
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz);
  if (len < 1e-6) { xx = 1; xy = 0; xz = 0; }
  else { xx /= len; xy /= len; xz /= len; }

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4Multiply(out, a, b) {
  const o = out === a || out === b ? new Float32Array(16) : out;
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4 + 0];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    o[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  if (o !== out) out.set(o);
  return out;
}

export function mat4FromTRS(out, pos, rotY, tiltZ, scale) {
  // Applies scale -> spin around local Y -> axial tilt around Z -> translate
  const cy = Math.cos(rotY), sy = Math.sin(rotY);
  const ct = Math.cos(tiltZ), st = Math.sin(tiltZ);

  // R = Rz(tilt) * Ry(rotY)
  const r00 = ct * cy,  r01 = -st, r02 = ct * sy;
  const r10 = st * cy,  r11 =  ct, r12 = st * sy;
  const r20 = -sy,      r21 =  0,  r22 = cy;

  const sx = Array.isArray(scale) ? scale[0] : scale;
  const syS = Array.isArray(scale) ? scale[1] : scale;
  const sz = Array.isArray(scale) ? scale[2] : scale;

  out[0] = r00 * sx;  out[1] = r10 * sx;  out[2] = r20 * sx;  out[3] = 0;
  out[4] = r01 * syS; out[5] = r11 * syS; out[6] = r21 * syS; out[7] = 0;
  out[8] = r02 * sz;  out[9] = r12 * sz;  out[10] = r22 * sz; out[11] = 0;
  out[12] = pos[0];   out[13] = pos[1];   out[14] = pos[2];   out[15] = 1;
  return out;
}

// Project a 3D point with viewProj matrix -> normalized screen coordinates [0..1] + visible flag
export function projectPoint(worldPos, viewProj) {
  const x = worldPos[0], y = worldPos[1], z = worldPos[2];
  const cx = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
  const cy = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
  const cz = viewProj[2] * x + viewProj[6] * y + viewProj[10] * z + viewProj[14];
  const cw = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
  if (cw <= 0.001) return null;
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  const ndcZ = cz / cw;
  if (ndcZ < -1 || ndcZ > 1) return null;
  return {
    x: (ndcX * 0.5 + 0.5),
    y: (1.0 - (ndcY * 0.5 + 0.5)),
    depth: cw,
  };
}

// Ray-sphere intersection for clicking celestial bodies in 3D space
export function intersectRaySphere(rayOrigin, rayDir, center, radius) {
  const ox = rayOrigin[0] - center[0];
  const oy = rayOrigin[1] - center[1];
  const oz = rayOrigin[2] - center[2];
  const b = ox * rayDir[0] + oy * rayDir[1] + oz * rayDir[2];
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : -1;
}
