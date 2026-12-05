// Multi-Scale Cosmic Zoom Camera (Local Group 10 Mly -> Laniakea 520 Mly -> CMB Horizon 93 Gly)

import { vec3, v3Normalize, mat4Perspective, mat4LookAt, mat4Multiply } from '../../math.js';

export class UniverseCamera {
  constructor(canvas) {
    this.canvas = canvas;
    this.active = false;

    // Open directly on the breathtaking Nature-2014 Laniakea Supercluster gravitational watershed!
    this.distance = 128.0;
    this.theta = 0.18;
    this.phi = 1.32;
    this.fov = 48;

    this.targetDistance = this.distance;
    this.targetTheta = this.theta;
    this.targetPhi = this.phi;

    this.minDistance = 4.0;
    this.maxDistance = 1350.0;

    this.focusPos = vec3(-6, -2, -4);
    this.worldEye = vec3(60, 60, 110);
    this.basis = new Float32Array(9);
    this.viewMat = new Float32Array(16);
    this.projMat = new Float32Array(16);
    this.viewProj = new Float32Array(16);

    this.isDragging = false;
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
    this.targetTheta -= dx * 0.0052;
    this.targetPhi = Math.max(0.06, Math.min(Math.PI - 0.06, this.targetPhi - dy * 0.0052));
  }

  _onPointerUp() {
    this.isDragging = false;
    this.userInteracting = false;
  }

  _onWheel(e) {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.00125);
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

  flyTo(dist, theta, phi) {
    if (dist !== undefined) this.targetDistance = Math.max(this.minDistance, Math.min(this.maxDistance, dist));
    if (phi !== undefined) this.targetPhi = phi;
    if (theta !== undefined) {
      let diff = ((theta - this.targetTheta + Math.PI) % (2 * Math.PI)) - Math.PI;
      if (diff < -Math.PI) diff += 2 * Math.PI;
      this.targetTheta += diff;
    }
  }

  update(dt, state, targetWorldPos, aspect) {
    const rotSpd = 1.15 * dt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.targetTheta -= rotSpd;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.targetTheta += rotSpd;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
      this.targetPhi = Math.max(0.06, this.targetPhi - rotSpd * 0.85);
    }
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
      this.targetPhi = Math.min(Math.PI - 0.06, this.targetPhi + rotSpd * 0.85);
    }
    if (this.keys.has('Equal') || this.keys.has('NumpadAdd')) {
      this.targetDistance = Math.max(this.minDistance, this.targetDistance * (1 - 1.2 * dt));
    }
    if (this.keys.has('Minus') || this.keys.has('NumpadSubtract')) {
      this.targetDistance = Math.min(this.maxDistance, this.targetDistance * (1 + 1.2 * dt));
    }

    if (state.autoOrbit && !this.userInteracting && !state.paused) {
      this.targetTheta += state.autoOrbitSpeed * dt;
    }

    const damp = 1.0 - Math.exp(-6.0 * dt);
    this.distance += (this.targetDistance - this.distance) * damp;
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;

    const focusDamp = 1.0 - Math.exp(-7.0 * dt);
    this.focusPos[0] += (targetWorldPos[0] - this.focusPos[0]) * focusDamp;
    this.focusPos[1] += (targetWorldPos[1] - this.focusPos[1]) * focusDamp;
    this.focusPos[2] += (targetWorldPos[2] - this.focusPos[2]) * focusDamp;

    const sinPhi = Math.sin(this.phi);
    const cosPhi = Math.cos(this.phi);
    const sinTheta = Math.sin(this.theta);
    const cosTheta = Math.cos(this.theta);

    this.worldEye[0] = this.focusPos[0] + this.distance * sinPhi * sinTheta;
    this.worldEye[1] = this.focusPos[1] + this.distance * cosPhi;
    this.worldEye[2] = this.focusPos[2] + this.distance * sinPhi * cosTheta;

    // Adaptive near/far clipping across 3 orders of magnitude
    const near = Math.max(0.15, Math.min(4.0, this.distance * 0.012));
    const far = 4200.0;
    mat4Perspective(this.projMat, (this.fov * Math.PI) / 180, aspect, near, far);
    mat4LookAt(this.viewMat, this.worldEye, this.focusPos, [0, 1, 0]);
    mat4Multiply(this.viewProj, this.projMat, this.viewMat);

    const fwd = v3Normalize(vec3(), [
      this.focusPos[0] - this.worldEye[0],
      this.focusPos[1] - this.worldEye[1],
      this.focusPos[2] - this.worldEye[2],
    ]);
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
}
