// 3D Tidal Disruption Event (TDE) Scene:
// 65,000 GPU Stellar Debris Particles + Supermassive Black Hole Shadow & Photon Ring + Roche Limit Ring + Middle-Mouse Pan

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import { vec3, v3Normalize, mat4Perspective, mat4LookAt, mat4Multiply, mat4FromTRS } from '../../math.js';
import { createSphereMesh, createOrbitCircle } from '../solarsystem/geometry.js';
import { SKYBOX_FRAG, ORBIT_VERT, ORBIT_FRAG } from '../solarsystem/shaders.js';
import { TDE_DEFAULT_STATE, TDE_PRESETS } from './data.js';
import {
  createTDEDebrisMesh,
  TDE_DEBRIS_VERT,
  TDE_DEBRIS_FRAG,
  TDE_BH_VERT,
  TDE_BH_FRAG,
} from './shaders.js';

const QUALITY_SCALE = {
  performance: { scale: 0.72, maxDpr: 1.0, countMult: 0.62 },
  high:        { scale: 0.95, maxDpr: 1.5, countMult: 1.00 },
  ultra:       { scale: 1.00, maxDpr: 2.0, countMult: 1.00 },
};

export class TDEScene {
  constructor(gl, canvas, postProcessor, onPresetChange, onSyncUI) {
    this.id = 'tde';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onPresetChange = onPresetChange;
    this.onSyncUI = onSyncUI;

    this.state = { ...TDE_DEFAULT_STATE, ...TDE_PRESETS.sunlike.params };
    this.activePresetId = 'sunlike';
    this.simTime = 0;

    // Damped 3D orbit + middle-mouse pan camera
    this.distance = 48.0;
    this.targetDistance = 48.0;
    this.theta = 0.62;
    this.targetTheta = 0.62;
    this.phi = 0.90; // Elevated 3/4 orbital plane vantage showing full tidal spiral + escaping tail!
    this.targetPhi = 0.90;
    this.fov = 46;
    this.panOffset = vec3(0, 0, 0);
    this.targetPanOffset = vec3(0, 0, 0);
    this.worldEye = vec3(20, 26, 30);
    this.basis = new Float32Array(9);
    this.viewMat = new Float32Array(16);
    this.projMat = new Float32Array(16);
    this.viewProj = new Float32Array(16);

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

    this._initGL();
  }

  _initGL() {
    const gl = this.gl;
    this.programs = {
      sky:    createProgram(gl, FULLSCREEN_VERT, SKYBOX_FRAG),
      debris: createProgram(gl, TDE_DEBRIS_VERT, TDE_DEBRIS_FRAG),
      bh:     createProgram(gl, TDE_BH_VERT, TDE_BH_FRAG),
      orbit:  createProgram(gl, ORBIT_VERT, ORBIT_FRAG),
    };
    this.uniforms = {};
    for (const [k, p] of Object.entries(this.programs)) {
      this.uniforms[k] = cacheUniforms(gl, p);
    }

    this.debrisMesh = createTDEDebrisMesh(gl, 65000);
    this.bhSphere = createSphereMesh(gl, 40, 64);
    this.rocheRing = createOrbitCircle(gl, 128);
  }

  selectPreset(id) {
    const p = TDE_PRESETS[id];
    if (!p) return;
    this.activePresetId = id;
    Object.assign(this.state, p.params);
    if (this.onPresetChange) this.onPresetChange(p);
  }

  replayDisruption() {
    this.state.phase = 0.02;
    this.state.autoPlay = true;
    this.state.paused = false;
    if (this.onSyncUI) this.onSyncUI();
  }

  getActivePreset() {
    return TDE_PRESETS[this.activePresetId] || TDE_PRESETS.sunlike;
  }

  getPresets() {
    return Object.values(TDE_PRESETS);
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
      const s = this.distance * 0.00145;
      const b = this.basis;
      this.targetPanOffset[0] += (-b[0] * dx + b[3] * dy) * s;
      this.targetPanOffset[1] += (-b[1] * dx + b[4] * dy) * s;
      this.targetPanOffset[2] += (-b[2] * dx + b[5] * dy) * s;
    } else {
      this.targetTheta -= dx * 0.0052;
      this.targetPhi = Math.max(0.08, Math.min(Math.PI - 0.08, this.targetPhi - dy * 0.0052));
    }
  }

  _onPointerUp() {
    this.isDragging = false;
  }

  _onWheel(e) {
    e.preventDefault();
    this.targetDistance = Math.max(10.0, Math.min(135.0, this.targetDistance * Math.exp(e.deltaY * 0.0011)));
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  resetCamera() {
    this.targetDistance = 48.0;
    this.targetPhi = 0.90;
    this.targetPanOffset.fill(0);
  }

  resize(cssWidth, cssHeight) {
    const q = QUALITY_SCALE[this.state.quality] || QUALITY_SCALE.high;
    const dpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);
    const dispDpr = Math.min(window.devicePixelRatio || 1, 2);
    const dispW = Math.max(2, Math.floor(cssWidth * dispDpr));
    const dispH = Math.max(2, Math.floor(cssHeight * dispDpr));
    const renW = Math.max(2, Math.floor(cssWidth * dpr * q.scale));
    const renH = Math.max(2, Math.floor(cssHeight * dpr * q.scale));
    this.canvas.width = dispW;
    this.canvas.height = dispH;
    this.post.resize(renW, renH, dispW, dispH);
  }

  update(rawDt, wallDt) {
    if (!this.state.paused) {
      this.simTime += rawDt * this.state.timeScale;
      if (this.state.autoPlay) {
        this.state.phase += rawDt * 0.055 * this.state.timeScale;
        if (this.state.phase > 1.0) this.state.phase = 0.02;
        if (this.onSyncUI) this.onSyncUI();
      }
    }

    const rotSpd = 1.05 * wallDt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.targetTheta -= rotSpd;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.targetTheta += rotSpd;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) this.targetPhi = Math.max(0.08, this.targetPhi - rotSpd * 0.8);
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) this.targetPhi = Math.min(Math.PI - 0.08, this.targetPhi + rotSpd * 0.8);
    if (this.state.autoOrbit && !this.isDragging && !this.state.paused) {
      this.targetTheta += this.state.autoOrbitSpeed * wallDt;
    }

    const damp = 1.0 - Math.exp(-7.5 * wallDt);
    this.distance += (this.targetDistance - this.distance) * damp;
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;
    this.panOffset[0] += (this.targetPanOffset[0] - this.panOffset[0]) * damp;
    this.panOffset[1] += (this.targetPanOffset[1] - this.panOffset[1]) * damp;
    this.panOffset[2] += (this.targetPanOffset[2] - this.panOffset[2]) * damp;

    const sp = Math.sin(this.phi), cp = Math.cos(this.phi);
    const st = Math.sin(this.theta), ct = Math.cos(this.theta);
    this.worldEye[0] = this.panOffset[0] + this.distance * sp * st;
    this.worldEye[1] = this.panOffset[1] + this.distance * cp;
    this.worldEye[2] = this.panOffset[2] + this.distance * sp * ct;

    const aspect = this.canvas.width / Math.max(this.canvas.height, 1);
    mat4Perspective(this.projMat, (this.fov * Math.PI) / 180, aspect, 0.25, 900.0);
    mat4LookAt(this.viewMat, this.worldEye, this.panOffset, [0, 1, 0]);
    mat4Multiply(this.viewProj, this.projMat, this.viewMat);

    const fwd = v3Normalize(vec3(), [
      this.panOffset[0] - this.worldEye[0],
      this.panOffset[1] - this.worldEye[1],
      this.panOffset[2] - this.worldEye[2],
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

  render(realTime) {
    const gl = this.gl;
    const q = QUALITY_SCALE[this.state.quality] || QUALITY_SCALE.high;
    this.post.beginScenePass();

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Deep-Space Skybox
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    gl.useProgram(this.programs.sky);
    gl.uniform2f(this.uniforms.sky.uResolution, this.post.renderWidth, this.post.renderHeight);
    gl.uniformMatrix3fv(this.uniforms.sky.uCamBasis, false, this.basis);
    gl.uniform1f(this.uniforms.sky.uTanHalfFov, Math.tan((this.fov * Math.PI) / 360));
    gl.bindVertexArray(this.post.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Central Supermassive Black Hole Event Horizon Sphere + Photon Ring (writes depth so back debris is cleanly eclipsed!)
    // Note: createSphereMesh winds triangles clockwise, so FRONT faces outward -> cull FRONT to cull back hemisphere? Wait:
    // CW outward triangles are BACK-facing in default CCW WebGL, so gl.cullFace(gl.FRONT) keeps the outer front hemisphere!
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.programs.bh);
    const bhModel = mat4FromTRS(new Float32Array(16), [0, 0, 0], 0, 0, 3.05);
    gl.uniformMatrix4fv(this.uniforms.bh.uModel, false, bhModel);
    gl.uniformMatrix4fv(this.uniforms.bh.uViewProj, false, this.viewProj);
    gl.uniform3fv(this.uniforms.bh.uCamPos, this.worldEye);
    gl.uniform1f(this.uniforms.bh.uGlow, 0.55 + 0.95 * Math.min(1, this.state.phase * 1.4));
    gl.bindVertexArray(this.bhSphere.vao);
    gl.drawElements(gl.TRIANGLES, this.bhSphere.indexCount, this.bhSphere.indexType, 0);

    // 3. Subtle Roche Limit Boundary Ring
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    if (this.state.showRocheRing) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.programs.orbit);
      const rModel = mat4FromTRS(new Float32Array(16), [0, 0, 0], 0, 0, 9.2);
      gl.uniformMatrix4fv(this.uniforms.orbit.uModel, false, rModel);
      gl.uniformMatrix4fv(this.uniforms.orbit.uViewProj, false, this.viewProj);
      gl.uniform3f(this.uniforms.orbit.uColor, 0.38, 0.72, 1.0);
      gl.uniform1f(this.uniforms.orbit.uAlpha, 0.24);
      gl.bindVertexArray(this.rocheRing.vao);
      gl.drawArrays(gl.LINE_STRIP, 0, this.rocheRing.vertexCount);
    }

    // 4. 65,000 Hydrodynamic Spaghettified Stellar Debris Plasma Particles
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.programs.debris);
    const du = this.uniforms.debris;
    gl.uniformMatrix4fv(du.uViewProj, false, this.viewProj);
    gl.uniform3fv(du.uCamPos, this.worldEye);
    gl.uniform1f(du.uPhase, this.state.phase);
    gl.uniform1f(du.uTime, this.simTime);
    gl.uniform1f(du.uTidalStretch, this.state.tidalStretch);
    gl.uniform1f(du.uStarTemp, this.state.starTemp);
    gl.uniform1f(du.uShockGlow, this.state.shockGlow);
    gl.uniform1f(du.uViewportHeight, this.post.renderHeight);

    const drawCount = Math.floor(this.debrisMesh.count * q.countMult);
    gl.bindVertexArray(this.debrisMesh.vao);
    gl.drawArrays(gl.POINTS, 0, drawCount);

    gl.disable(gl.BLEND);
    gl.depthMask(true);

    this.post.finishAndComposite(
      {
        exposure: this.state.exposure,
        bloomIntensity: this.state.bloomIntensity,
        anamorphicFlare: this.state.anamorphicFlare,
        chromaticAberration: this.state.chromaticAberration,
        filmGrain: this.state.filmGrain,
        bloomThreshold: 0.78,
      },
      realTime
    );
  }

  getTelemetry(fps) {
    const ph = this.state.phase;
    let stage;
    if (ph < 0.20) stage = '逼近洛希极限';
    else if (ph < 0.42) stage = '潮汐撕裂 · 意大利面化';
    else if (ph < 0.70) stage = '近心点激波自相交';
    else stage = '偏心吸积盘 + 逃逸潮汐尾';

    return [
      { label: '当前阶段', value: stage, accent: ph >= 0.20 && ph <= 0.75 },
      { label: '演化进度', value: `${Math.round(ph * 100)}%` },
      { label: '模拟粒子', value: '65k 等离子体' },
      { label: '恒星温度', value: `${Math.round(this.state.starTemp).toLocaleString()} K` },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    const peak = Math.sin(Math.min(1, this.state.phase) * Math.PI);
    return {
      mass: 1.1,
      spin: 0.75,
      diskDensity: 0.45 + peak * 0.9,
      jetIntensity: 0.25 + peak * 0.45,
      camDist: Math.max(8, this.distance * 0.42),
    };
  }
}
