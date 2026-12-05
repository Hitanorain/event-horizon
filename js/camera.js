// Smooth Damped Orbital Camera with attach/detach lifecycle for Multi-Scene Observatory

export class OrbitCamera {
  constructor(canvas, initial = {}) {
    this.canvas = canvas;
    this.active = false;

    this.distance = initial.camDistance ?? 33.5;
    this.theta = initial.camTheta ?? 0.52;
    this.phi = initial.camPhi ?? 1.43;
    this.fov = initial.camFov ?? 46;
    this.roll = 0.11;

    this.targetDistance = this.distance;
    this.targetTheta = this.theta;
    this.targetPhi = this.phi;
    this.targetFov = this.fov;

    this.minDistance = 5.2;
    this.maxDistance = 88.0;

    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.pinchDist = 0;
    this.userInteracting = false;
    this.keys = new Set();

    this._pos = new Float32Array(3);
    this._basis = new Float32Array(9);

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
  }

  attach() {
    if (this.active) return;
    this.active = true;
    const el = this.canvas;
    el.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    el.addEventListener('wheel', this._onWheel, { passive: false });
    el.addEventListener('contextmenu', this._onContextMenu);
    el.addEventListener('touchstart', this._onTouchStart, { passive: true });
    el.addEventListener('touchmove', this._onTouchMove, { passive: true });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  detach() {
    if (!this.active) return;
    this.active = false;
    this.isDragging = false;
    this.userInteracting = false;
    this.keys.clear();
    const el = this.canvas;
    el.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    el.removeEventListener('wheel', this._onWheel);
    el.removeEventListener('contextmenu', this._onContextMenu);
    el.removeEventListener('touchstart', this._onTouchStart);
    el.removeEventListener('touchmove', this._onTouchMove);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }

  _onPointerDown(e) {
    if (e.button !== 0 && e.button !== 2) return;
    this.isDragging = true;
    this.userInteracting = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }

  _onPointerMove(e) {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;

    this.targetTheta -= dx * 0.0055;
    this.targetPhi = Math.max(0.08, Math.min(Math.PI - 0.08, this.targetPhi - dy * 0.0055));
  }

  _onPointerUp() {
    this.isDragging = false;
    this.userInteracting = false;
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0011);
    this.targetDistance = Math.max(this.minDistance, Math.min(this.maxDistance, this.targetDistance * factor));
  }

  _onTouchStart(e) {
    if (e.touches.length === 2) {
      this.pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }

  _onTouchMove(e) {
    if (e.touches.length === 2 && this.pinchDist > 0) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = this.pinchDist / Math.max(dist, 1);
      this.pinchDist = dist;
      this.targetDistance = Math.max(this.minDistance, Math.min(this.maxDistance, this.targetDistance * ratio));
    }
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  flyTo({ distance, phi, fov }) {
    if (distance !== undefined) this.targetDistance = distance;
    if (phi !== undefined) this.targetPhi = phi;
    if (fov !== undefined) this.targetFov = fov;
  }

  reset(state) {
    this.targetDistance = state.camDistance ?? 33.5;
    this.targetPhi = state.camPhi ?? 1.43;
    this.targetFov = state.camFov ?? 46;
  }

  update(dt, state) {
    const safeMin = Math.max(4.4 * state.mass, 3.8);
    this.minDistance = safeMin;
    if (this.targetDistance < safeMin) this.targetDistance = safeMin;

    const rotSpeed = 1.15 * dt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.targetTheta -= rotSpeed;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.targetTheta += rotSpeed;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
      this.targetPhi = Math.max(0.08, this.targetPhi - rotSpeed * 0.8);
    }
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
      this.targetPhi = Math.min(Math.PI - 0.08, this.targetPhi + rotSpeed * 0.8);
    }
    if (this.keys.has('Equal') || this.keys.has('NumpadAdd')) {
      this.targetDistance = Math.max(this.minDistance, this.targetDistance * (1 - 0.9 * dt));
    }
    if (this.keys.has('Minus') || this.keys.has('NumpadSubtract')) {
      this.targetDistance = Math.min(this.maxDistance, this.targetDistance * (1 + 0.9 * dt));
    }

    if (state.autoOrbit && !this.userInteracting && !state.paused) {
      this.targetTheta += state.autoOrbitSpeed * dt;
    }

    const damp = 1.0 - Math.exp(-8.0 * dt);
    this.distance += (this.targetDistance - this.distance) * damp;
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;
    this.fov += (this.targetFov - this.fov) * damp;
  }

  getCameraData() {
    const sinPhi = Math.sin(this.phi);
    const cosPhi = Math.cos(this.phi);
    const sinTheta = Math.sin(this.theta);
    const cosTheta = Math.cos(this.theta);

    const px = this.distance * sinPhi * sinTheta;
    const py = this.distance * cosPhi;
    const pz = this.distance * sinPhi * cosTheta;

    this._pos[0] = px;
    this._pos[1] = py;
    this._pos[2] = pz;

    const invLen = 1.0 / Math.max(Math.hypot(px, py, pz), 1e-5);
    const fx = -px * invLen;
    const fy = -py * invLen;
    const fz = -pz * invLen;

    let rx = -fz;
    let ry = 0.0;
    let rz = fx;
    const rLen = Math.hypot(rx, ry, rz);
    if (rLen < 1e-5) { rx = 1.0; ry = 0.0; rz = 0.0; }
    else { rx /= rLen; ry /= rLen; rz /= rLen; }

    let ux = ry * fz - rz * fy;
    let uy = rz * fx - rx * fz;
    let uz = rx * fy - ry * fx;

    const cr = Math.cos(this.roll);
    const sr = Math.sin(this.roll);
    const r2x = rx * cr + ux * sr;
    const r2y = ry * cr + uy * sr;
    const r2z = rz * cr + uz * sr;
    const u2x = -rx * sr + ux * cr;
    const u2y = -ry * sr + uy * cr;
    const u2z = -rz * sr + uz * cr;

    const b = this._basis;
    b[0] = r2x; b[1] = r2y; b[2] = r2z;
    b[3] = u2x; b[4] = u2y; b[5] = u2z;
    b[6] = fx;  b[7] = fy;  b[8] = fz;

    return {
      position: this._pos,
      basis: this._basis,
      tanHalfFov: Math.tan((this.fov * Math.PI) / 360.0),
      distance: this.distance,
    };
  }
}
