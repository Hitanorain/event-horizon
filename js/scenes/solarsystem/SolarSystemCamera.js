// Target-Tracking Orbital & Zoom-to-Surface Camera for Solar System Scene

import { vec3, v3Sub, v3Normalize, mat4Perspective, mat4LookAt, mat4Multiply } from '../../math.js';

export class SolarSystemCamera {
  constructor(canvas, onClickPick) {
    this.canvas = canvas;
    this.onClickPick = onClickPick;
    this.active = false;

    this.distance = 178.0;
    this.theta = 0.72;
    this.phi = 1.06; // Elegant 3/4 solar system overview angle
    this.fov = 45;

    this.targetDistance = this.distance;
    this.targetTheta = this.theta;
    this.targetPhi = this.phi;

    this.minDistance = 16.0;
    this.maxDistance = 560.0;

    // Smoothly interpolated world-space focus point (tracks moving planets seamlessly)
    this.focusPos = vec3(0, 0, 0);
    this.worldEye = vec3(0, 60, 160);
    this.basis = new Float32Array(9);
    this.viewMat = new Float32Array(16);
    this.projMat = new Float32Array(16);
    this.viewProj = new Float32Array(16);
    this.relViewProj = new Float32Array(16); // Camera-centered ViewProj (eye at 0,0,0)

    this.isDragging = false;
    this.dragDist = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.pinchDist = 0;
    this.userInteracting = false;
    this.keys = new Set();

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
    this.dragDist = 0;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }

  _onPointerMove(e) {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.dragDist += Math.hypot(dx, dy);
    this.lastX = e.clientX;
    this.lastY = e.clientY;

    this.targetTheta -= dx * 0.0052;
    this.targetPhi = Math.max(0.08, Math.min(Math.PI - 0.08, this.targetPhi - dy * 0.0052));
  }

  _onPointerUp(e) {
    if (this.isDragging && this.dragDist < 6 && e.type === 'pointerup' && this.onClickPick) {
      this.onClickPick(e.clientX, e.clientY);
    }
    this.isDragging = false;
    this.userInteracting = false;
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.00115);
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

  flyToDistance(dist, phi = null, theta = null) {
    this.targetDistance = Math.max(this.minDistance, Math.min(this.maxDistance, dist));
    if (phi !== null) this.targetPhi = phi;
    if (theta !== null) {
      // Shortest angular path around 2*PI so camera never spins wildly
      let diff = ((theta - this.targetTheta + Math.PI) % (2 * Math.PI)) - Math.PI;
      if (diff < -Math.PI) diff += 2 * Math.PI;
      this.targetTheta += diff;
    }
  }

  update(dt, state, targetWorldPos, bodyRadius, aspect) {
    // Allow seamless zooming all the way down to 1.24x planet radius for low-orbit surface inspection!
    this.minDistance = Math.max(0.42, bodyRadius * 1.24);
    this.maxDistance = 580.0;
    if (this.targetDistance < this.minDistance) this.targetDistance = this.minDistance;

    // Keyboard navigation
    const rotSpd = 1.15 * dt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.targetTheta -= rotSpd;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.targetTheta += rotSpd;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
      this.targetPhi = Math.max(0.08, this.targetPhi - rotSpd * 0.85);
    }
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
      this.targetPhi = Math.min(Math.PI - 0.08, this.targetPhi + rotSpd * 0.85);
    }
    if (this.keys.has('Equal') || this.keys.has('NumpadAdd')) {
      this.targetDistance = Math.max(this.minDistance, this.targetDistance * (1 - 1.1 * dt));
    }
    if (this.keys.has('Minus') || this.keys.has('NumpadSubtract')) {
      this.targetDistance = Math.min(this.maxDistance, this.targetDistance * (1 + 1.1 * dt));
    }

    if (state.autoOrbit && !this.userInteracting && !state.paused) {
      this.targetTheta += state.autoOrbitSpeed * dt;
    }

    // Smooth exponential damping
    const damp = 1.0 - Math.exp(-7.5 * dt);
    this.distance += (this.targetDistance - this.distance) * damp;
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;

    // Smoothly track moving target planet
    const focusDamp = 1.0 - Math.exp(-9.5 * dt);
    this.focusPos[0] += (targetWorldPos[0] - this.focusPos[0]) * focusDamp;
    this.focusPos[1] += (targetWorldPos[1] - this.focusPos[1]) * focusDamp;
    this.focusPos[2] += (targetWorldPos[2] - this.focusPos[2]) * focusDamp;

    const sinPhi = Math.sin(this.phi);
    const cosPhi = Math.cos(this.phi);
    const sinTheta = Math.sin(this.theta);
    const cosTheta = Math.cos(this.theta);

    const ox = this.distance * sinPhi * sinTheta;
    const oy = this.distance * cosPhi;
    const oz = this.distance * sinPhi * cosTheta;

    this.worldEye[0] = this.focusPos[0] + ox;
    this.worldEye[1] = this.focusPos[1] + oy;
    this.worldEye[2] = this.focusPos[2] + oz;

    // Dynamic near clip so low-orbit surface closeups NEVER clip the planet mesh!
    const altitude = Math.max(0.05, this.distance - bodyRadius);
    const near = Math.max(0.012, Math.min(0.6, altitude * 0.14));
    const far = 2400.0;

    mat4Perspective(this.projMat, (this.fov * Math.PI) / 180, aspect, near, far);
    mat4LookAt(this.viewMat, this.worldEye, this.focusPos, [0, 1, 0]);
    mat4Multiply(this.viewProj, this.projMat, this.viewMat);

    // Camera-centered ViewProj (eye at 0,0,0 looking at focusPos - worldEye = (-ox, -oy, -oz))
    const relTarget = [-ox, -oy, -oz];
    const relView = new Float32Array(16);
    mat4LookAt(relView, [0, 0, 0], relTarget, [0, 1, 0]);
    mat4Multiply(this.relViewProj, this.projMat, relView);

    // Camera basis for skybox & sun corona billboarding
    const fwd = v3Normalize(vec3(), relTarget);
    const right = v3Normalize(vec3(), [-fwd[2], 0, fwd[0]]);
    if (Math.hypot(right[0], right[1], right[2]) < 1e-4) { right[0] = 1; right[1] = 0; right[2] = 0; }
    const up = [
      right[1] * fwd[2] - right[2] * fwd[1],
      right[2] * fwd[0] - right[0] * fwd[2],
      right[0] * fwd[1] - right[1] * fwd[0],
    ];

    this.basis[0] = right[0]; this.basis[1] = right[1]; this.basis[2] = right[2];
    this.basis[3] = up[0];    this.basis[4] = up[1];    this.basis[5] = up[2];
    this.basis[6] = fwd[0];   this.basis[7] = fwd[1];   this.basis[8] = fwd[2];
  }

  getPickRay(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / Math.max(rect.height, 1)) * 2;
    const aspect = rect.width / Math.max(rect.height, 1);
    const tanHalf = Math.tan((this.fov * Math.PI) / 360);

    const b = this.basis;
    const dir = vec3(
      b[6] + b[0] * (ndcX * aspect * tanHalf) + b[3] * (ndcY * tanHalf),
      b[7] + b[1] * (ndcX * aspect * tanHalf) + b[4] * (ndcY * tanHalf),
      b[8] + b[2] * (ndcX * aspect * tanHalf) + b[5] * (ndcY * tanHalf)
    );
    v3Normalize(dir, dir);
    return { origin: this.worldEye, dir };
  }
}
