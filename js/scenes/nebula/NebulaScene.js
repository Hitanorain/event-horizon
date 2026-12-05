// 3D Volumetric Raymarched Supernova Remnant & Emission Nebula Scene
// Supports: Crab Nebula M1, Pillars of Creation M16, Ring Nebula M57 + Hubble/Natural/JWST Palettes + Middle-Mouse Pan

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import { vec3 } from '../../math.js';
import { NEBULA_DEFAULT_STATE, NEBULA_PRESETS } from './data.js';
import { NEBULA_VOLUMETRIC_FRAG } from './shaders.js';

const QUALITY_CFG = {
  performance: { scale: 0.62, maxDpr: 1.0, steps: 48 },
  high:        { scale: 0.85, maxDpr: 1.5, steps: 68 },
  ultra:       { scale: 1.00, maxDpr: 2.0, steps: 90 },
};

export class NebulaScene {
  constructor(gl, canvas, postProcessor, onPresetChange) {
    this.id = 'nebula';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onPresetChange = onPresetChange;

    this.state = { ...NEBULA_DEFAULT_STATE, ...NEBULA_PRESETS.crab.params };
    this.activePresetId = 'crab';
    this.simTime = 0;

    this.distance = 13.8;
    this.targetDistance = 13.8;
    this.theta = 0.45;
    this.targetTheta = 0.45;
    this.phi = 1.28;
    this.targetPhi = 1.28;
    this.fov = 46;
    this.panOffset = vec3(0, 0, 0);
    this.targetPanOffset = vec3(0, 0, 0);
    this._pos = new Float32Array(3);
    this._basis = new Float32Array(9);

    this.active = false;
    this.isDragging = false;
    this.dragMode = 'orbit';
    this.lastX = 0;
    this.lastY = 0;
    this.keys = new Set();

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
    this._onMouseDown = (e) => { if (e.button === 1) e.preventDefault(); };

    this.program = createProgram(gl, FULLSCREEN_VERT, NEBULA_VOLUMETRIC_FRAG);
    this.uniforms = cacheUniforms(gl, this.program);
  }

  selectPreset(id) {
    const p = NEBULA_PRESETS[id];
    if (!p) return;
    this.activePresetId = id;
    Object.assign(this.state, p.params);
    this.targetDistance = p.camDist;
    this.targetPhi = p.camPhi;
    this.targetPanOffset.fill(0);
    if (this.onPresetChange) this.onPresetChange(p);
  }

  getActivePreset() {
    return NEBULA_PRESETS[this.activePresetId] || NEBULA_PRESETS.crab;
  }

  getPresets() {
    return Object.values(NEBULA_PRESETS);
  }

  mount() {
    if (!this.active) {
      this.active = true;
      const el = this.canvas;
      el.addEventListener('pointerdown', this._onPointerDown);
      el.addEventListener('mousedown', this._onMouseDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
      el.addEventListener('wheel', this._onWheel, { passive: false });
      el.addEventListener('contextmenu', this._onContextMenu);
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
    }
    this.resize(window.innerWidth, window.innerHeight);
    if (this.onPresetChange) this.onPresetChange(this.getActivePreset());
  }

  unmount() {
    if (this.active) {
      this.active = false;
      this.isDragging = false;
      this.keys.clear();
      const el = this.canvas;
      el.removeEventListener('pointerdown', this._onPointerDown);
      el.removeEventListener('mousedown', this._onMouseDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      el.removeEventListener('wheel', this._onWheel);
      el.removeEventListener('contextmenu', this._onContextMenu);
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
    }
  }

  _onPointerDown(e) {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    if (e.button === 1) e.preventDefault();
    this.isDragging = true;
    this.dragMode = (e.button === 1 || (e.button === 0 && e.shiftKey)) ? 'pan' : 'orbit';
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
    if (this.dragMode === 'pan') {
      const s = this.distance * 0.0014;
      const b = this._basis;
      this.targetPanOffset[0] += (-b[0] * dx + b[3] * dy) * s;
      this.targetPanOffset[1] += (-b[1] * dx + b[4] * dy) * s;
      this.targetPanOffset[2] += (-b[2] * dx + b[5] * dy) * s;
    } else {
      this.targetTheta -= dx * 0.0052;
      this.targetPhi = Math.max(0.10, Math.min(Math.PI - 0.10, this.targetPhi - dy * 0.0052));
    }
  }

  _onPointerUp() {
    this.isDragging = false;
  }

  _onWheel(e) {
    e.preventDefault();
    this.targetDistance = Math.max(4.2, Math.min(26.0, this.targetDistance * Math.exp(e.deltaY * 0.0011)));
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  resetCamera() {
    const p = this.getActivePreset();
    this.targetDistance = p.camDist;
    this.targetPhi = p.camPhi;
    this.targetPanOffset.fill(0);
  }

  resize(cssWidth, cssHeight) {
    const cfg = QUALITY_CFG[this.state.quality] || QUALITY_CFG.high;
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
    const dispDpr = Math.min(window.devicePixelRatio || 1, 2);
    const dispW = Math.max(2, Math.floor(cssWidth * dispDpr));
    const dispH = Math.max(2, Math.floor(cssHeight * dispDpr));
    const renW = Math.max(2, Math.floor(cssWidth * dpr * cfg.scale));
    const renH = Math.max(2, Math.floor(cssHeight * dpr * cfg.scale));
    this.canvas.width = dispW;
    this.canvas.height = dispH;
    this.post.resize(renW, renH, dispW, dispH);
  }

  update(rawDt, wallDt) {
    if (!this.state.paused) {
      this.simTime += rawDt;
    }

    const rotSpd = 1.0 * wallDt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.targetTheta -= rotSpd;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.targetTheta += rotSpd;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) this.targetPhi = Math.max(0.10, this.targetPhi - rotSpd * 0.8);
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) this.targetPhi = Math.min(Math.PI - 0.10, this.targetPhi + rotSpd * 0.8);
    if (this.state.autoOrbit && !this.isDragging && !this.state.paused) {
      this.targetTheta += this.state.autoOrbitSpeed * wallDt;
    }

    const damp = 1.0 - Math.exp(-7.0 * wallDt);
    this.distance += (this.targetDistance - this.distance) * damp;
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;
    this.panOffset[0] += (this.targetPanOffset[0] - this.panOffset[0]) * damp;
    this.panOffset[1] += (this.targetPanOffset[1] - this.panOffset[1]) * damp;
    this.panOffset[2] += (this.targetPanOffset[2] - this.panOffset[2]) * damp;
  }

  render(realTime) {
    const gl = this.gl;
    const cfg = QUALITY_CFG[this.state.quality] || QUALITY_CFG.high;
    const sp = Math.sin(this.phi), cp = Math.cos(this.phi);
    const st = Math.sin(this.theta), ct = Math.cos(this.theta);
    const ox = this.distance * sp * st;
    const oy = this.distance * cp;
    const oz = this.distance * sp * ct;

    this._pos[0] = ox + this.panOffset[0];
    this._pos[1] = oy + this.panOffset[1];
    this._pos[2] = oz + this.panOffset[2];

    const inv = 1.0 / Math.max(Math.hypot(ox, oy, oz), 1e-5);
    const fx = -ox * inv, fy = -oy * inv, fz = -oz * inv;
    let rx = -fz, ry = 0, rz = fx;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; rz /= rl;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;

    const b = this._basis;
    b[0] = rx; b[1] = ry; b[2] = rz;
    b[3] = ux; b[4] = uy; b[5] = uz;
    b[6] = fx; b[7] = fy; b[8] = fz;

    this.post.beginScenePass();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program);

    const u = this.uniforms;
    const preset = this.getActivePreset();
    gl.uniform2f(u.uResolution, this.post.renderWidth, this.post.renderHeight);
    gl.uniform1f(u.uTime, this.simTime);
    gl.uniform3fv(u.uCamPos, this._pos);
    gl.uniformMatrix3fv(u.uCamBasis, false, this._basis);
    gl.uniform1f(u.uTanHalfFov, Math.tan((this.fov * Math.PI) / 360));

    gl.uniform1i(u.uNebulaType, preset.typeId);
    gl.uniform1i(u.uPalette, Math.round(this.state.palette));
    gl.uniform1f(u.uDensity, this.state.density);
    gl.uniform1f(u.uTurbulence, this.state.turbulence);
    gl.uniform1f(u.uIonization, this.state.ionization);
    gl.uniform1f(u.uExpansionSpeed, this.state.expansionSpeed);
    gl.uniform1i(u.uSteps, cfg.steps);

    gl.bindVertexArray(this.post.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.post.finishAndComposite(
      {
        exposure: this.state.exposure,
        bloomIntensity: this.state.bloomIntensity,
        anamorphicFlare: this.state.anamorphicFlare,
        chromaticAberration: this.state.chromaticAberration,
        filmGrain: this.state.filmGrain,
        bloomThreshold: 0.96,
      },
      realTime
    );
  }

  getTelemetry(fps) {
    const p = this.getActivePreset();
    const palNames = ['Hubble SHO', 'Hα / O-III 自然谱', 'JWST 红外谱'];
    return [
      { label: '星云目标', value: p.name },
      { label: '观测波段', value: palNames[Math.round(this.state.palette)] || palNames[0], accent: true },
      { label: '物理尺度', value: p.facts.diameter },
      { label: '距离', value: p.facts.distance.split(' ')[0] + ' ly' },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    return {
      mass: 1.05,
      spin: 0.25,
      diskDensity: 0.55 * this.state.density,
      jetIntensity: 0.2 * this.state.ionization,
      camDist: 16.0,
    };
  }
}
