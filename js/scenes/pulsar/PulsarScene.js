// 3D Pulsar Magnetosphere & Neutron Star Scene
// Features: Spinning Neutron Star, Tilted 3D Dipole Field Lines, Twin Relativistic Lighthouse Beams,
// Chandra X-ray Pulsar Wind Nebula Torus, Live Beam-Sweep Pulse Detection & Middle-Mouse Pan!

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import { vec3, v3Normalize, mat4Perspective, mat4LookAt, mat4Multiply, mat4FromTRS } from '../../math.js';
import { createSphereMesh } from '../solarsystem/geometry.js';
import { SKYBOX_FRAG } from '../solarsystem/shaders.js';
import { PULSAR_DEFAULT_STATE, PULSAR_PRESETS } from './data.js';
import {
  createDipoleFieldLines,
  createBeamConesMesh,
  createWindNebulaParticles,
  NEUTRON_STAR_VERT,
  NEUTRON_STAR_FRAG,
  FIELD_LINE_VERT,
  FIELD_LINE_FRAG,
  BEAM_CONE_VERT,
  BEAM_CONE_FRAG,
  PWN_VERT,
  PWN_FRAG,
} from './shaders.js';

const QUALITY_SCALE = {
  performance: { scale: 0.72, maxDpr: 1.0 },
  high:        { scale: 0.95, maxDpr: 1.5 },
  ultra:       { scale: 1.00, maxDpr: 2.0 },
};

export class PulsarScene {
  constructor(gl, canvas, postProcessor, onPresetChange) {
    this.id = 'pulsar';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onPresetChange = onPresetChange;

    this.state = { ...PULSAR_DEFAULT_STATE, ...PULSAR_PRESETS.crab.params };
    this.activePresetId = 'crab';
    this.simTime = 0;
    this.spinAngle = 0;
    this.pulseSignal = 0; // 0..1 live lighthouse sweep intensity hitting the camera!

    // Smooth 3D orbit + middle-mouse pan camera
    this.distance = 44.0;
    this.targetDistance = 44.0;
    this.theta = 0.55;
    this.targetTheta = 0.55;
    this.phi = 1.14;
    this.targetPhi = 1.14;
    this.fov = 46;
    this.panOffset = vec3(0, 0, 0);
    this.targetPanOffset = vec3(0, 0, 0);
    this.worldEye = vec3(0, 16, 40);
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
      sky:   createProgram(gl, FULLSCREEN_VERT, SKYBOX_FRAG),
      star:  createProgram(gl, NEUTRON_STAR_VERT, NEUTRON_STAR_FRAG),
      field: createProgram(gl, FIELD_LINE_VERT, FIELD_LINE_FRAG),
      beam:  createProgram(gl, BEAM_CONE_VERT, BEAM_CONE_FRAG),
      pwn:   createProgram(gl, PWN_VERT, PWN_FRAG),
    };
    this.uniforms = {};
    for (const [k, p] of Object.entries(this.programs)) {
      this.uniforms[k] = cacheUniforms(gl, p);
    }

    this.sphereMesh = createSphereMesh(gl, 40, 64);
    this.fieldMesh = createDipoleFieldLines(gl);
    this.beamMesh = createBeamConesMesh(gl, 48, 24);
    this.pwnMesh = createWindNebulaParticles(gl, 24000);
  }

  selectPreset(presetId) {
    const p = PULSAR_PRESETS[presetId];
    if (!p) return;
    this.activePresetId = presetId;
    Object.assign(this.state, p.params);
    if (this.onPresetChange) this.onPresetChange(p);
  }

  getActivePreset() {
    return PULSAR_PRESETS[this.activePresetId] || PULSAR_PRESETS.crab;
  }

  getPresets() {
    return Object.values(PULSAR_PRESETS);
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
    this.targetDistance = Math.max(9.0, Math.min(130.0, this.targetDistance * Math.exp(e.deltaY * 0.0011)));
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  resetCamera() {
    this.targetDistance = 44.0;
    this.targetPhi = 1.14;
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
      this.simTime += rawDt;
      this.spinAngle += rawDt * 2.6 * this.state.spinSpeed;
    }

    const rotSpd = 1.1 * wallDt;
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
    mat4Perspective(this.projMat, (this.fov * Math.PI) / 180, aspect, 0.2, 800.0);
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

    // Compute live lighthouse beam alignment with observer line-of-sight!
    const obRad = (this.state.obliquity * Math.PI) / 180;
    const magAxisX = Math.sin(obRad) * Math.cos(this.spinAngle);
    const magAxisY = Math.cos(obRad);
    const magAxisZ = Math.sin(obRad) * Math.sin(this.spinAngle);
    const camDir = v3Normalize(vec3(), this.worldEye);
    const align = Math.abs(magAxisX * camDir[0] + magAxisY * camDir[1] + magAxisZ * camDir[2]);
    this.pulseSignal = Math.pow(Math.max(0, (align - 0.84) / 0.16), 2.5);
  }

  // Build rotation matrix: tilt magnetic axis by obliquity around Z, THEN spin around world Y!
  _buildMagnetModel(out, scale = 1.0) {
    const ob = (this.state.obliquity * Math.PI) / 180;
    const cy = Math.cos(this.spinAngle), sy = Math.sin(this.spinAngle);
    const ct = Math.cos(ob), st = Math.sin(ob);
    // R = Ry(spin) * Rz(obliquity) -> local +Y magnetic pole precesses around world +Y spin axis!
    const r00 = cy * ct, r01 = -cy * st, r02 = sy;
    const r10 = st,      r11 = ct,       r12 = 0;
    const r20 = -sy * ct, r21 = sy * st, r22 = cy;

    out[0] = r00 * scale; out[1] = r10 * scale; out[2] = r20 * scale; out[3] = 0;
    out[4] = r01 * scale; out[5] = r11 * scale; out[6] = r21 * scale; out[7] = 0;
    out[8] = r02 * scale; out[9] = r12 * scale; out[10] = r22 * scale; out[11] = 0;
    out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
    return out;
  }

  render(realTime) {
    const gl = this.gl;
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

    const magModel = this._buildMagnetModel(new Float32Array(16), 1.0);
    const starModel = this._buildMagnetModel(new Float32Array(16), 1.45);
    const normalMat = new Float32Array([
      magModel[0], magModel[1], magModel[2],
      magModel[4], magModel[5], magModel[6],
      magModel[8], magModel[9], magModel[10],
    ]);

    // 2. Glowing Ultra-Dense Neutron Star (createSphereMesh uses CW outward winding -> cull FRONT keeps outer hemisphere)
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.programs.star);
    const su = this.uniforms.star;
    gl.uniformMatrix4fv(su.uModel, false, starModel);
    gl.uniformMatrix4fv(su.uViewProj, false, this.viewProj);
    gl.uniformMatrix3fv(su.uNormalMat, false, normalMat);
    gl.uniform3fv(su.uCamPos, this.worldEye);
    gl.uniform1f(su.uTime, this.simTime);
    gl.bindVertexArray(this.sphereMesh.vao);
    gl.drawElements(gl.TRIANGLES, this.sphereMesh.indexCount, this.sphereMesh.indexType, 0);

    // 3. Chandra-style Pulsar Wind Nebula (PWN) Torus & Spin-Axis X-Ray Jet
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    if (this.state.nebulaIntensity > 0.01) {
      gl.useProgram(this.programs.pwn);
      const pu = this.uniforms.pwn;
      gl.uniformMatrix4fv(pu.uViewProj, false, this.viewProj);
      gl.uniform3fv(pu.uCamPos, this.worldEye);
      gl.uniform1f(pu.uTime, this.simTime * (0.6 + 0.5 * this.state.spinSpeed));
      gl.uniform1f(pu.uViewportHeight, this.post.renderHeight);
      gl.uniform1f(pu.uNebulaIntensity, this.state.nebulaIntensity);
      gl.bindVertexArray(this.pwnMesh.vao);
      gl.drawArrays(gl.POINTS, 0, this.pwnMesh.count);
    }

    // 4. 3D Precessing Magnetic Dipole Field Lines
    if (this.state.fieldDensity > 0.01) {
      gl.useProgram(this.programs.field);
      const fu = this.uniforms.field;
      gl.uniformMatrix4fv(fu.uModel, false, magModel);
      gl.uniformMatrix4fv(fu.uViewProj, false, this.viewProj);
      gl.uniform1f(fu.uTime, this.simTime);
      gl.uniform1f(fu.uStrength, this.state.fieldDensity);
      gl.bindVertexArray(this.fieldMesh.vao);
      gl.drawArrays(gl.LINES, 0, this.fieldMesh.vertexCount);
    }

    // 5. Twin Relativistic Synchrotron Lighthouse Beam Cones
    if (this.state.beamIntensity > 0.01) {
      gl.useProgram(this.programs.beam);
      const bu = this.uniforms.beam;
      gl.uniformMatrix4fv(bu.uModel, false, magModel);
      gl.uniformMatrix4fv(bu.uViewProj, false, this.viewProj);
      gl.uniformMatrix3fv(bu.uNormalMat, false, normalMat);
      gl.uniform1f(bu.uTime, this.simTime);
      gl.uniform1f(bu.uBeamIntensity, this.state.beamIntensity * (1.0 + 0.65 * this.pulseSignal));
      gl.bindVertexArray(this.beamMesh.vao);
      gl.drawElements(gl.TRIANGLES, this.beamMesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);

    this.post.finishAndComposite(
      {
        exposure: this.state.exposure + this.pulseSignal * 0.25,
        bloomIntensity: this.state.bloomIntensity + this.pulseSignal * 0.35,
        anamorphicFlare: this.state.anamorphicFlare + this.pulseSignal * 0.45,
        chromaticAberration: this.state.chromaticAberration,
        filmGrain: this.state.filmGrain,
        bloomThreshold: 0.78,
      },
      realTime
    );
  }

  getTelemetry(fps) {
    const p = this.getActivePreset();
    const signalStr = this.pulseSignal > 0.25 ? '● PULSE PEAK' : '○ Scanning';
    return [
      { label: '脉冲星目标', value: p.name },
      { label: '磁轴倾角 α', value: `${Math.round(this.state.obliquity)}°` },
      { label: '射电脉冲信号', value: signalStr, accent: this.pulseSignal > 0.25 },
      { label: '表面磁场', value: p.facts.bfield },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    return {
      mass: 0.72 + this.pulseSignal * 0.15,
      spin: Math.min(0.99, 0.35 + this.state.spinSpeed * 0.3),
      diskDensity: 0.55 + this.pulseSignal * 0.9,
      jetIntensity: 0.45 + this.state.beamIntensity * 0.35,
      camDist: Math.max(8, this.distance * 0.45),
    };
  }
}
