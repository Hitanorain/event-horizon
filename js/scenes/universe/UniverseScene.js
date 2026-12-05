// Observable Universe Multi-Scale Scene:
// Local Group (Milky Way, M31, M33, M51, M104, M87) -> Laniakea Supercluster + Gravitational Flow ->
// Sloan Great Wall & Boötes Void -> 93-Billion-Light-Year Cosmic Web -> Planck CMB Horizon

import { createProgram, cacheUniforms } from '../../postprocess.js';
import { mat4FromTRS, projectPoint } from '../../math.js';
import { createSphereMesh } from '../solarsystem/geometry.js';
import { BEACON_VERT, BEACON_FRAG } from '../galaxy/shaders.js';
import {
  UNIVERSE_DEFAULT_STATE,
  UNIVERSE_STOPS,
  UNIVERSE_EXTRA_LABELS,
  STOP_BY_ID,
} from './data.js';
import {
  createCosmicWebPoints,
  createLaniakeaFlowLines,
  createDarkMatterWebLines,
} from './geometry.js';
import {
  UNIVERSE_POINT_VERT,
  UNIVERSE_POINT_FRAG,
  STREAMLINE_VERT,
  STREAMLINE_FRAG,
  CMB_SPHERE_VERT,
  CMB_SPHERE_FRAG,
} from './shaders.js';
import { UniverseCamera } from './UniverseCamera.js';

const QUALITY_SCALE = {
  performance: { scale: 0.72, maxDpr: 1.0, densityMult: 0.65 },
  high:        { scale: 0.95, maxDpr: 1.5, densityMult: 1.00 },
  ultra:       { scale: 1.00, maxDpr: 2.0, densityMult: 1.00 },
};

export class UniverseScene {
  constructor(gl, canvas, postProcessor, onStopChange) {
    this.id = 'universe';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onStopChange = onStopChange;

    this.state = { ...UNIVERSE_DEFAULT_STATE };
    this.simTime = 0;
    this.focusedId = 'laniakea';
    this.camera = new UniverseCamera(canvas);

    this._initGL();
    this._createLabelsDOM();
  }

  _initGL() {
    const gl = this.gl;

    this.programs = {
      points:     createProgram(gl, UNIVERSE_POINT_VERT, UNIVERSE_POINT_FRAG),
      streamline: createProgram(gl, STREAMLINE_VERT, STREAMLINE_FRAG),
      cmb:        createProgram(gl, CMB_SPHERE_VERT, CMB_SPHERE_FRAG),
      beacon:     createProgram(gl, BEACON_VERT, BEACON_FRAG),
    };

    this.uniforms = {};
    for (const [k, p] of Object.entries(this.programs)) {
      this.uniforms[k] = cacheUniforms(gl, p);
    }

    const web = createCosmicWebPoints(gl);
    this.pointsMesh = { vao: web.vao, count: web.count };
    this.laniakeaLines = createLaniakeaFlowLines(gl);
    this.dmWebLines = createDarkMatterWebLines(gl, web.filamentNodes);
    this.cmbSphere = createSphereMesh(gl, 48, 72);

    this.beaconVao = gl.createVertexArray();
    gl.bindVertexArray(this.beaconVao);
    const bBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  _createLabelsDOM() {
    this.labelLayer = document.getElementById('universe-labels-layer');
    this.labelEls = new Map();
    if (!this.labelLayer) return;
    this.labelLayer.innerHTML = '';

    for (const item of UNIVERSE_EXTRA_LABELS) {
      const btn = document.createElement('button');
      let extraCls = '';
      if (item.accent === 'home') extraCls = 'is-solar-home';
      else if (item.accent === 'gold') extraCls = 'is-gold-node';
      else if (item.accent === 'void') extraCls = 'is-void-node';
      else if (item.accent === 'cyan') extraCls = 'is-cyan-node';

      btn.className = `solar-label galaxy-label ${extraCls}`;
      btn.innerHTML = `<span class="solar-label-dot"></span><span class="solar-label-text">${item.name}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.focusStop(item.focusId);
      });
      this.labelLayer.appendChild(btn);
      this.labelEls.set(item.id, btn);
    }
  }

  mount() {
    this.camera.attach();
    if (this.labelLayer) {
      this.labelLayer.style.pointerEvents = 'none';
      this.labelLayer.style.display = this.state.showLabels ? 'block' : 'none';
    }
    this.resize(window.innerWidth, window.innerHeight);
    if (this.onStopChange) this.onStopChange(this.getFocusedStop());
  }

  unmount() {
    this.camera.detach();
    if (this.labelLayer) this.labelLayer.style.display = 'none';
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

  focusStop(stopId) {
    const st = STOP_BY_ID[stopId];
    if (!st) return;
    this.focusedId = stopId;
    this.camera.flyTo(st.camDist, st.camTheta, st.camPhi);
    if (this.onStopChange) this.onStopChange(st);
  }

  resetCamera() {
    this.focusStop('laniakea');
  }

  getFocusedStop() {
    return STOP_BY_ID[this.focusedId] || STOP_BY_ID.laniakea;
  }

  getStops() {
    return UNIVERSE_STOPS;
  }

  update(rawDt, wallDt) {
    if (!this.state.paused) {
      this.simTime += rawDt * this.state.timeScale;
    }

    const st = this.getFocusedStop();
    const aspect = this.canvas.width / Math.max(this.canvas.height, 1);
    this.camera.update(wallDt, this.state, st.pos, aspect);
    this._updateLabels();
  }

  _updateLabels() {
    if (!this.labelLayer) return;
    const show = this.state.showLabels;
    this.labelLayer.style.pointerEvents = 'none';
    this.labelLayer.style.display = show ? 'block' : 'none';
    if (!show) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const camDist = this.camera.distance;

    for (const item of UNIVERSE_EXTRA_LABELS) {
      const el = this.labelEls.get(item.id);
      if (!el) continue;

      if (item.accent === 'void' && !this.state.showVoids) {
        el.style.display = 'none';
        continue;
      }

      if (camDist < item.minDist || camDist > item.maxDist) {
        el.style.display = 'none';
        continue;
      }

      const proj = projectPoint([item.pos[0], item.pos[1] + 1.8, item.pos[2]], this.camera.viewProj);
      if (!proj || proj.x < 0.04 || proj.x > 0.96 || proj.y < 0.08 || proj.y > 0.90) {
        el.style.display = 'none';
        continue;
      }

      el.style.display = 'flex';
      el.style.transform = `translate3d(${(proj.x * w).toFixed(1)}px, ${(proj.y * h).toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  render(realTime) {
    const gl = this.gl;
    const q = QUALITY_SCALE[this.state.quality] || QUALITY_SCALE.high;
    this.post.beginScenePass();

    gl.clearColor(0.002, 0.003, 0.007, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    const vp = this.camera.viewProj;
    const camEye = this.camera.worldEye;
    const basis = this.camera.basis;

    // -------------------------------------------------------------------------
    // 1. Dark Matter Cosmic Web Filament Strands (930-Gly Spiderweb)
    // -------------------------------------------------------------------------
    if (this.state.filamentWeb > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.programs.streamline);
      const su = this.uniforms.streamline;
      gl.uniformMatrix4fv(su.uViewProj, false, vp);
      gl.uniform1f(su.uTime, this.simTime);
      gl.uniform1f(su.uStrength, this.state.filamentWeb);

      gl.bindVertexArray(this.dmWebLines.vao);
      gl.drawArrays(gl.LINES, 0, this.dmWebLines.vertexCount);
    }

    // -------------------------------------------------------------------------
    // 2. Animated Laniakea Supercluster Gravitational Flow Streamlines!
    // -------------------------------------------------------------------------
    if (this.state.laniakeaFlow > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.programs.streamline);
      const su = this.uniforms.streamline;
      gl.uniformMatrix4fv(su.uViewProj, false, vp);
      gl.uniform1f(su.uTime, this.simTime);
      gl.uniform1f(su.uStrength, this.state.laniakeaFlow);

      gl.bindVertexArray(this.laniakeaLines.vao);
      gl.drawArrays(gl.LINES, 0, this.laniakeaLines.vertexCount);
    }

    // -------------------------------------------------------------------------
    // 3. 140,000+ Famous 3D Galaxies + Laniakea + Sloan Great Wall + Voronoi Cosmic Web
    // -------------------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.programs.points);
    const pu = this.uniforms.points;
    gl.uniformMatrix4fv(pu.uViewProj, false, vp);
    gl.uniform3fv(pu.uCamPos, camEye);
    gl.uniform1f(pu.uViewportHeight, this.post.renderHeight);
    gl.uniform1f(pu.uTime, this.simTime);

    const drawCount = Math.floor(
      this.pointsMesh.count * Math.max(0.20, Math.min(1.0, this.state.galaxyDensity * q.densityMult))
    );
    gl.bindVertexArray(this.pointsMesh.vao);
    gl.drawArrays(gl.POINTS, 0, drawCount);

    // -------------------------------------------------------------------------
    // 4. Great Attractor Radiance & Milky Way Home Reticle Beacon
    // -------------------------------------------------------------------------
    gl.useProgram(this.programs.beacon);
    const bu = this.uniforms.beacon;
    gl.uniformMatrix4fv(bu.uViewProj, false, vp);
    gl.uniform3f(bu.uCamRight, basis[0], basis[1], basis[2]);
    gl.uniform3f(bu.uCamUp, basis[3], basis[4], basis[5]);
    gl.uniform1f(bu.uTime, realTime);
    gl.bindVertexArray(this.beaconVao);

    // Great Attractor golden gravitational basin glow at (-32, -8, -22)
    if (this.state.laniakeaFlow > 0.05) {
      gl.uniform3f(bu.uWorldPos, -32.0, -8.0, -22.0);
      gl.uniform1f(bu.uSize, 15.0 * this.state.laniakeaFlow);
      gl.uniform1i(bu.uBeaconType, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // Milky Way home locator pulse at (0, 0, 0)
    if (this.state.showLabels && this.camera.distance > 14 && this.camera.distance < 340) {
      gl.uniform3f(bu.uWorldPos, 0, 0, 0);
      gl.uniform1f(bu.uSize, Math.max(1.8, this.camera.distance * 0.038));
      gl.uniform1i(bu.uBeaconType, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // -------------------------------------------------------------------------
    // 5. Translucent Planck Satellite CMB Primordial Horizon Sphere (R = 465)
    // -------------------------------------------------------------------------
    if (this.state.cmbHorizon > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.programs.cmb);
      const cmbu = this.uniforms.cmb;
      const model = mat4FromTRS(new Float32Array(16), [0, 0, 0], this.simTime * 0.006, 0, 465.0);
      gl.uniformMatrix4fv(cmbu.uModel, false, model);
      gl.uniformMatrix4fv(cmbu.uViewProj, false, vp);
      gl.uniform3fv(cmbu.uCamPos, camEye);
      gl.uniform1f(cmbu.uOpacity, this.state.cmbHorizon);

      gl.bindVertexArray(this.cmbSphere.vao);
      gl.drawElements(gl.TRIANGLES, this.cmbSphere.indexCount, this.cmbSphere.indexType, 0);
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);

    // -------------------------------------------------------------------------
    // 6. Shared Cinematic HDR Bloom + Anamorphic Flare + ACES Filmic Composite
    // -------------------------------------------------------------------------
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
    const d = this.camera.distance;
    // Map camera distance onto human-readable astrophysical scale (Mly -> Gly)
    let scaleStr;
    if (d < 28) scaleStr = `${(d * 0.55).toFixed(1)} 百万光年`;
    else if (d < 180) scaleStr = `${(d * 0.036).toFixed(2)} 亿光年`;
    else scaleStr = `${(d * 0.085).toFixed(1)} 亿光年`;

    const st = this.getFocusedStop();
    const q = QUALITY_SCALE[this.state.quality] || QUALITY_SCALE.high;
    const ptsK = Math.round((this.pointsMesh.count * this.state.galaxyDensity * q.densityMult) / 1000);

    return [
      { label: '当前尺度', value: st.name },
      { label: '观测视域', value: scaleStr, accent: true },
      { label: '宇宙视界', value: '930 亿光年' },
      { label: '星系节点', value: `${ptsK}k` },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    const norm = Math.min(1, this.camera.distance / 800.0);
    return {
      mass: 1.55 - norm * 0.4,
      spin: 0.35,
      diskDensity: 0.5 + 0.4 * this.state.laniakeaFlow,
      jetIntensity: 0.25 * this.state.filamentWeb,
      camDist: 14.0 + norm * 16.0,
    };
  }
}
