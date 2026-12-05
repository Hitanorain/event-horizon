// Relativistic Black Hole Scene (plugged cleanly into Shared HDR Post-Processor & Cosmic Observatory)

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { BLACKHOLE_FRAG } from '../../shaders/blackhole.frag.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import { DEFAULT_STATE, PRESETS, computeISCOinRs } from '../../presets.js';
import { OrbitCamera } from '../../camera.js';

const QUALITY_CONFIG = {
  performance: { scale: 0.62, maxDpr: 1.0, maxSteps: 140, stepScale: 1.22 },
  high:        { scale: 0.88, maxDpr: 1.5, maxSteps: 215, stepScale: 0.98 },
  ultra:       { scale: 1.00, maxDpr: 2.0, maxSteps: 290, stepScale: 0.82 },
};

export class BlackHoleScene {
  constructor(gl, canvas, postProcessor, onSyncUI) {
    this.id = 'blackhole';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onSyncUI = onSyncUI;

    this.state = { ...DEFAULT_STATE, ...PRESETS.gargantua.params };
    this.activePresetId = 'gargantua';
    this.camera = new OrbitCamera(canvas, this.state);

    this.program = createProgram(gl, FULLSCREEN_VERT, BLACKHOLE_FRAG);
    this.uniforms = cacheUniforms(gl, this.program);

    this.tweenTarget = null;
    this.tweenStart = null;
    this.tweenStartTime = 0;
    this.TWEEN_DURATION_MS = 850;

    this.bodies = {
      planetPos: new Float32Array(3),
      planetRadius: 1.05,
      starPos: new Float32Array(3),
      starRadius: 1.65,
      galaxyDir: new Float32Array([-0.52, 0.14, -0.84]),
    };
    const g = this.bodies.galaxyDir;
    const glLen = Math.hypot(g[0], g[1], g[2]);
    g[0] /= glLen; g[1] /= glLen; g[2] /= glLen;

    this.simTime = 0;
    this.orbitAnglePlanet = 0.65;
    this.orbitAngleStar = 2.85;
    this._updateBodies(0);
  }

  mount() {
    this.camera.attach();
    this.resize(window.innerWidth, window.innerHeight);
  }

  unmount() {
    this.camera.detach();
  }

  resize(cssWidth, cssHeight) {
    const cfg = QUALITY_CONFIG[this.state.quality] || QUALITY_CONFIG.high;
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

  selectPreset(presetId) {
    const preset = PRESETS[presetId];
    if (!preset) return;
    this.activePresetId = presetId;
    this.tweenStart = { ...this.state };
    this.tweenTarget = { ...preset.params };
    this.tweenStartTime = performance.now();

    for (const k of ['showPlanet', 'showCompanion', 'showGalaxy']) {
      if (preset.params[k] !== undefined) this.state[k] = preset.params[k];
    }

    this.camera.flyTo({
      distance: preset.params.camDistance,
      phi: preset.params.camPhi,
      fov: preset.params.camFov,
    });

    if (presetId === 'einstein') {
      this.alignCameraToGalaxy();
    }
  }

  cancelTween() {
    this.tweenTarget = null;
  }

  alignCameraToGalaxy() {
    this.state.showGalaxy = true;
    const gx = -this.bodies.galaxyDir[0];
    const gy = -this.bodies.galaxyDir[1];
    const gz = -this.bodies.galaxyDir[2];
    const targetTheta = Math.atan2(gx, gz);
    const targetPhi = Math.acos(Math.max(-0.98, Math.min(0.98, gy)));

    let diff = ((targetTheta - this.camera.targetTheta + Math.PI) % (2 * Math.PI)) - Math.PI;
    if (diff < -Math.PI) diff += 2 * Math.PI;
    this.camera.targetTheta += diff;
    this.camera.targetPhi = targetPhi;
  }

  resetCamera() {
    this.camera.reset(this.state);
  }

  _updateBodies(dt) {
    const speed = this.state.orbitSpeed * this.state.timeScale;
    if (!this.state.paused) {
      this.orbitAnglePlanet += dt * 0.24 * speed;
      this.orbitAngleStar += dt * 0.17 * speed;
    }

    const rPlanet = Math.max(12.5 * this.state.mass, this.state.diskOuterRadius * this.state.mass * 1.38);
    const incP = 0.15;
    this.bodies.planetPos[0] = Math.cos(this.orbitAnglePlanet) * rPlanet;
    this.bodies.planetPos[1] = Math.sin(this.orbitAnglePlanet) * Math.sin(incP) * rPlanet;
    this.bodies.planetPos[2] = Math.sin(this.orbitAnglePlanet) * Math.cos(incP) * rPlanet;
    this.bodies.planetRadius = 1.05 * Math.pow(this.state.mass, 0.35);

    const rStar = Math.max(17.5 * this.state.mass, this.state.diskOuterRadius * this.state.mass * 1.75);
    const incS = -0.20;
    this.bodies.starPos[0] = Math.cos(this.orbitAngleStar) * rStar;
    this.bodies.starPos[1] = Math.sin(this.orbitAngleStar) * Math.sin(incS) * rStar;
    this.bodies.starPos[2] = Math.sin(this.orbitAngleStar) * Math.cos(incS) * rStar;
    this.bodies.starRadius = 1.65 * Math.pow(this.state.mass, 0.3);
  }

  update(rawDt, wallDt, nowMs) {
    if (this.tweenTarget) {
      const progress = Math.min(1.0, (nowMs - this.tweenStartTime) / this.TWEEN_DURATION_MS);
      const t = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      for (const [k, targetVal] of Object.entries(this.tweenTarget)) {
        if (typeof targetVal === 'number' && typeof this.tweenStart[k] === 'number') {
          this.state[k] = this.tweenStart[k] + (targetVal - this.tweenStart[k]) * t;
        }
      }
      if (this.onSyncUI) this.onSyncUI();
      if (progress >= 1.0) this.tweenTarget = null;
    }

    if (!this.state.paused) {
      this.simTime += rawDt * this.state.timeScale;
    }

    this.camera.update(wallDt, this.state);
    this._updateBodies(rawDt);
  }

  render(realTime) {
    const gl = this.gl;
    const cfg = QUALITY_CONFIG[this.state.quality] || QUALITY_CONFIG.high;
    const camData = this.camera.getCameraData();

    this.post.beginScenePass();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(this.program);

    const u = this.uniforms;
    gl.uniform2f(u.uResolution, this.post.renderWidth, this.post.renderHeight);
    gl.uniform1f(u.uTime, this.simTime);

    gl.uniform3fv(u.uCamPos, camData.position);
    gl.uniformMatrix3fv(u.uCamBasis, false, camData.basis);
    gl.uniform1f(u.uTanHalfFov, camData.tanHalfFov);

    gl.uniform1f(u.uMass, this.state.mass);
    gl.uniform1f(u.uSpin, this.state.spin);
    gl.uniform1f(u.uIscoRs, computeISCOinRs(this.state.spin));
    gl.uniform1f(u.uLensing, this.state.lensing);
    gl.uniform1f(u.uDoppler, this.state.doppler);

    gl.uniform1f(u.uDiskDensity, this.state.diskDensity);
    gl.uniform1f(u.uDiskOuterRadius, this.state.diskOuterRadius);
    gl.uniform1f(u.uDiskThickness, this.state.diskThickness);
    gl.uniform1f(u.uDiskTemp, this.state.diskTemp);
    gl.uniform1f(u.uDiskTurbulence, this.state.diskTurbulence);
    gl.uniform1f(u.uDiskSpeed, this.state.diskSpeed);
    gl.uniform1f(u.uJetIntensity, this.state.jetIntensity);

    gl.uniform1f(u.uShowPlanet, this.state.showPlanet ? 1.0 : 0.0);
    gl.uniform3fv(u.uPlanetPos, this.bodies.planetPos);
    gl.uniform1f(u.uPlanetRadius, this.bodies.planetRadius);

    gl.uniform1f(u.uShowCompanion, this.state.showCompanion ? 1.0 : 0.0);
    gl.uniform3fv(u.uStarPos, this.bodies.starPos);
    gl.uniform1f(u.uStarRadius, this.bodies.starRadius);

    gl.uniform1f(u.uShowGalaxy, this.state.showGalaxy ? 1.0 : 0.0);
    gl.uniform3fv(u.uGalaxyDir, this.bodies.galaxyDir);

    gl.uniform1f(u.uStarDensity, this.state.starDensity);
    gl.uniform1f(u.uNebulaIntensity, this.state.nebulaIntensity);

    gl.uniform1i(u.uMaxSteps, cfg.maxSteps);
    gl.uniform1f(u.uStepScale, cfg.stepScale);

    gl.bindVertexArray(this.post.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.post.finishAndComposite(
      {
        exposure: this.state.exposure,
        bloomIntensity: this.state.bloomIntensity,
        anamorphicFlare: this.state.anamorphicFlare,
        chromaticAberration: this.state.chromaticAberration,
        filmGrain: this.state.filmGrain,
        bloomThreshold: 0.72,
      },
      realTime
    );
  }

  getTelemetry(fps) {
    const rs = 2.0 * this.state.mass;
    const iscoRs = computeISCOinRs(this.state.spin);
    const camDist = this.camera.distance;
    const distRs = camDist / Math.max(rs, 0.01);
    const ratio = Math.min(0.992, rs / Math.max(camDist, rs * 1.008));
    const dilation = 1.0 / Math.sqrt(1.0 - ratio);

    return [
      { label: 'Schwarzschild Rs', value: `${rs.toFixed(2)} rg` },
      { label: 'ISCO', value: `${iscoRs.toFixed(2)} Rs` },
      { label: '观测距离', value: `${distRs.toFixed(1)} Rs` },
      { label: '引力时间膨胀', value: `${dilation.toFixed(3)}×`, accent: true },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    return {
      mass: this.state.mass,
      spin: this.state.spin,
      diskDensity: this.state.diskDensity,
      jetIntensity: this.state.jetIntensity,
      camDist: this.camera.distance,
    };
  }
}
