// 3D Milky Way Barred Spiral Galaxy Scene (115,000+ HDR Stars + Volumetric H-II Nebulae + Dark Dust Lanes)

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import { projectPoint } from '../../math.js';
import { GALAXY_DEFAULT_STATE, GALAXY_LANDMARKS, LANDMARK_BY_ID } from './data.js';
import { createGalaxyStarsBuffer, createGalaxyCloudsMesh } from './geometry.js';
import {
  GALAXY_BG_FRAG,
  CLOUD_VERT,
  CLOUD_FRAG,
  STAR_VERT,
  STAR_FRAG,
  BEACON_VERT,
  BEACON_FRAG,
} from './shaders.js';
import { GalaxyCamera } from './GalaxyCamera.js';

const QUALITY_SCALE = {
  performance: { scale: 0.72, maxDpr: 1.0, starMult: 0.65 },
  high:        { scale: 0.95, maxDpr: 1.5, starMult: 1.00 },
  ultra:       { scale: 1.00, maxDpr: 2.0, starMult: 1.00 },
};

export class GalaxyScene {
  constructor(gl, canvas, postProcessor, onLandmarkChange) {
    this.id = 'galaxy';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onLandmarkChange = onLandmarkChange;

    this.state = { ...GALAXY_DEFAULT_STATE };
    this.simTime = 0;
    this.focusedId = 'overview';
    this.camera = new GalaxyCamera(canvas);

    this._initGL();
    this._createLabelsDOM();
  }

  _initGL() {
    const gl = this.gl;

    this.programs = {
      bg:     createProgram(gl, FULLSCREEN_VERT, GALAXY_BG_FRAG),
      cloud:  createProgram(gl, CLOUD_VERT, CLOUD_FRAG),
      star:   createProgram(gl, STAR_VERT, STAR_FRAG),
      beacon: createProgram(gl, BEACON_VERT, BEACON_FRAG),
    };

    this.uniforms = {};
    for (const [k, p] of Object.entries(this.programs)) {
      this.uniforms[k] = cacheUniforms(gl, p);
    }

    this.starsMesh = createGalaxyStarsBuffer(gl, 155000);
    this.nebulaMesh = createGalaxyCloudsMesh(gl, 1800, 'nebula');
    this.dustMesh = createGalaxyCloudsMesh(gl, 2100, 'dust');

    // Simple billboard quad VAO for Sgr A* core radiance & Solar System locator reticle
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
    this.labelLayer = document.getElementById('galaxy-labels-layer');
    this.labelEls = new Map();
    if (!this.labelLayer) return;
    this.labelLayer.innerHTML = '';

    for (const lm of GALAXY_LANDMARKS) {
      if (!lm.isPointLandmark) continue;
      const btn = document.createElement('button');
      btn.className = `solar-label galaxy-label ${lm.id === 'solar' ? 'is-solar-home' : ''}`;
      btn.innerHTML = `<span class="solar-label-dot"></span><span class="solar-label-text">${lm.name}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.focusLandmark(lm.id);
      });
      this.labelLayer.appendChild(btn);
      this.labelEls.set(lm.id, btn);
    }
  }

  // Compute live rotated 3D position of a landmark (matches shader pattern rotation!)
  getLandmarkWorldPos(lm) {
    const [x, y, z] = lm.pos;
    if (x === 0 && y === 0 && z === 0) return [0, 0, 0];
    const isHalo = lm.id === 'magellanic';
    const rot = this.simTime * (isHalo ? 0.012 : 0.065);
    const c = Math.cos(rot), s = Math.sin(rot);
    // Keep Solar System / Perseus Arm locked cleanly to spiral rotation!
    return [x * c - z * s, y, x * s + z * c];
  }

  mount() {
    this.camera.attach();
    if (this.labelLayer) {
      this.labelLayer.style.pointerEvents = 'none';
      this.labelLayer.style.display = this.state.showLandmarks ? 'block' : 'none';
    }
    this.resize(window.innerWidth, window.innerHeight);
    if (this.onLandmarkChange) this.onLandmarkChange(this.getFocusedLandmark());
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

  focusLandmark(id) {
    const lm = LANDMARK_BY_ID[id];
    if (!lm) return;
    this.focusedId = id;

    // For Solar System, orient camera right behind Solar System looking inward toward the Galactic Core!
    let targetTheta = lm.camTheta;
    if (id === 'solar') {
      const sp = this.getLandmarkWorldPos(lm);
      targetTheta = Math.atan2(sp[0], sp[2]); // Camera stands just outward of Solar System looking straight toward Sgr A*!
    } else if (lm.isPointLandmark && id !== 'core') {
      const rot = this.simTime * (id === 'magellanic' ? 0.012 : 0.065);
      targetTheta = lm.camTheta - rot;
    }

    this.camera.flyTo(lm.camDist, targetTheta, lm.camPhi);
    if (this.onLandmarkChange) this.onLandmarkChange(lm);
  }

  resetCamera() {
    this.focusLandmark('overview');
  }

  getFocusedLandmark() {
    return LANDMARK_BY_ID[this.focusedId] || LANDMARK_BY_ID.overview;
  }

  getLandmarks() {
    return GALAXY_LANDMARKS;
  }

  update(rawDt, wallDt) {
    if (!this.state.paused) {
      this.simTime += rawDt * this.state.timeScale;
    }

    const lm = this.getFocusedLandmark();
    const targetPos = this.getLandmarkWorldPos(lm);
    const aspect = this.canvas.width / Math.max(this.canvas.height, 1);

    this.camera.update(wallDt, this.state, targetPos, aspect);
    this._updateLabels();
  }

  _updateLabels() {
    if (!this.labelLayer) return;
    const show = this.state.showLandmarks;
    this.labelLayer.style.pointerEvents = 'none';
    this.labelLayer.style.display = show ? 'block' : 'none';
    if (!show) return;

    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const lm of GALAXY_LANDMARKS) {
      if (!lm.isPointLandmark) continue;
      const el = this.labelEls.get(lm.id);
      if (!el) continue;

      if (lm.id === 'magellanic' && !this.state.showHalo) {
        el.style.display = 'none';
        continue;
      }

      const pos = this.getLandmarkWorldPos(lm);
      const proj = projectPoint([pos[0], pos[1] + 2.2, pos[2]], this.camera.viewProj);
      if (!proj || proj.x < 0.04 || proj.x > 0.96 || proj.y < 0.08 || proj.y > 0.90) {
        el.style.display = 'none';
        continue;
      }

      el.style.display = 'flex';
      el.style.transform = `translate3d(${(proj.x * w).toFixed(1)}px, ${(proj.y * h).toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.classList.toggle('is-focused', lm.id === this.focusedId);
    }
  }

  render(realTime) {
    const gl = this.gl;
    const q = QUALITY_SCALE[this.state.quality] || QUALITY_SCALE.high;
    this.post.beginScenePass();

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    const basis = this.camera.basis;
    const camEye = this.camera.worldEye;
    const vp = this.camera.viewProj;

    // -------------------------------------------------------------------------
    // 1. Extragalactic Deep-Space Background
    // -------------------------------------------------------------------------
    gl.disable(gl.BLEND);
    gl.useProgram(this.programs.bg);
    gl.uniform2f(this.uniforms.bg.uResolution, this.post.renderWidth, this.post.renderHeight);
    gl.uniformMatrix3fv(this.uniforms.bg.uCamBasis, false, basis);
    gl.uniform1f(this.uniforms.bg.uTanHalfFov, Math.tan((this.camera.fov * Math.PI) / 360));
    gl.bindVertexArray(this.post.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -------------------------------------------------------------------------
    // 2. Volumetric Luminous Spiral-Arm Gas & H-II Emission Nebulae (Additive)
    // -------------------------------------------------------------------------
    if (this.state.nebulaBrightness > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.programs.cloud);
      const cu = this.uniforms.cloud;
      gl.uniformMatrix4fv(cu.uViewProj, false, vp);
      gl.uniform3fv(cu.uCamPos, camEye);
      gl.uniform3f(cu.uCamRight, basis[0], basis[1], basis[2]);
      gl.uniform3f(cu.uCamUp, basis[3], basis[4], basis[5]);
      gl.uniform1f(cu.uTime, this.simTime);
      gl.uniform1f(cu.uArmTwist, this.state.armTwist);
      gl.uniform1f(cu.uBarStrength, this.state.barStrength);
      gl.uniform1f(cu.uShowHalo, this.state.showHalo ? 1.0 : 0.0);
      gl.uniform1i(cu.uMode, 0);
      gl.uniform1f(cu.uStrength, this.state.nebulaBrightness);

      gl.bindVertexArray(this.nebulaMesh.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.nebulaMesh.count);
    }

    // -------------------------------------------------------------------------
    // 3. Blazing Golden Galactic Core Radiance (Sgr A* Nuclear Bulge Glow)
    // -------------------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.programs.beacon);
    const bu = this.uniforms.beacon;
    gl.uniformMatrix4fv(bu.uViewProj, false, vp);
    gl.uniform3f(bu.uCamRight, basis[0], basis[1], basis[2]);
    gl.uniform3f(bu.uCamUp, basis[3], basis[4], basis[5]);
    gl.uniform3f(bu.uWorldPos, 0, 0, 0);
    gl.uniform1f(bu.uSize, 16.5);
    gl.uniform1i(bu.uBeaconType, 0);
    gl.uniform1f(bu.uTime, realTime);
    gl.bindVertexArray(this.beaconVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // -------------------------------------------------------------------------
    // 4. Primary Background Starfield (72% of stars — sculpted by dark dust lanes!)
    // -------------------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.programs.star);
    const su = this.uniforms.star;
    gl.uniformMatrix4fv(su.uViewProj, false, vp);
    gl.uniform3fv(su.uCamPos, camEye);
    gl.uniform1f(su.uTime, this.simTime);
    gl.uniform1f(su.uArmTwist, this.state.armTwist);
    gl.uniform1f(su.uBarStrength, this.state.barStrength);
    gl.uniform1f(su.uShowHalo, this.state.showHalo ? 1.0 : 0.0);
    gl.uniform1f(su.uStarSize, this.state.starSize);
    gl.uniform1f(su.uNebulaBrightness, this.state.nebulaBrightness);
    gl.uniform1f(su.uViewportHeight, this.post.renderHeight);

    const drawCount = Math.floor(
      this.starsMesh.count * Math.max(0.15, Math.min(1.0, this.state.starDensity * q.starMult))
    );
    const bgStars = Math.floor(drawCount * 0.72);
    gl.bindVertexArray(this.starsMesh.vao);
    gl.drawArrays(gl.POINTS, 0, bgStars);

    // -------------------------------------------------------------------------
    // 5. Dark Absorbing Interstellar Dust Lanes (Sculpts Hubble-style Dark Rifts!)
    // -------------------------------------------------------------------------
    if (this.state.dustOpacity > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.programs.cloud);
      const cu = this.uniforms.cloud;
      gl.uniformMatrix4fv(cu.uViewProj, false, vp);
      gl.uniform3fv(cu.uCamPos, camEye);
      gl.uniform3f(cu.uCamRight, basis[0], basis[1], basis[2]);
      gl.uniform3f(cu.uCamUp, basis[3], basis[4], basis[5]);
      gl.uniform1f(cu.uTime, this.simTime);
      gl.uniform1f(cu.uArmTwist, this.state.armTwist);
      gl.uniform1f(cu.uBarStrength, this.state.barStrength);
      gl.uniform1f(cu.uShowHalo, 0.0);
      gl.uniform1i(cu.uMode, 1);
      gl.uniform1f(cu.uStrength, this.state.dustOpacity);

      gl.bindVertexArray(this.dustMesh.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.dustMesh.count);
    }

    // -------------------------------------------------------------------------
    // 6. Foreground Starlight & Halo Clusters (28% of stars gleaming over dust lanes)
    // -------------------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.programs.star);
    gl.bindVertexArray(this.starsMesh.vao);
    gl.drawArrays(gl.POINTS, bgStars, drawCount - bgStars);

    // -------------------------------------------------------------------------
    // 6. Solar System Pulsing Locator Reticle ("You Are Here" on Orion Spur)
    // -------------------------------------------------------------------------
    if (this.state.showLandmarks) {
      const solarPos = this.getLandmarkWorldPos(LANDMARK_BY_ID.solar);
      const distSolar = Math.hypot(
        solarPos[0] - camEye[0],
        solarPos[1] - camEye[1],
        solarPos[2] - camEye[2]
      );
      gl.useProgram(this.programs.beacon);
      gl.uniformMatrix4fv(bu.uViewProj, false, vp);
      gl.uniform3f(bu.uCamRight, basis[0], basis[1], basis[2]);
      gl.uniform3f(bu.uCamUp, basis[3], basis[4], basis[5]);
      gl.uniform3f(bu.uWorldPos, solarPos[0], solarPos[1], solarPos[2]);
      gl.uniform1f(bu.uSize, Math.max(1.2, Math.min(4.8, distSolar * 0.042)));
      gl.uniform1i(bu.uBeaconType, 1);
      gl.uniform1f(bu.uTime, realTime);
      gl.bindVertexArray(this.beaconVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    gl.disable(gl.BLEND);
    gl.depthMask(true);

    // -------------------------------------------------------------------------
    // 7. Shared Cinematic HDR Bloom + Anamorphic Flare + ACES Filmic Composite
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
    const eye = this.camera.worldEye;
    const distKly = Math.hypot(eye[0], eye[1], eye[2]);
    const q = QUALITY_SCALE[this.state.quality] || QUALITY_SCALE.high;
    const starsK = Math.round((this.starsMesh.count * this.state.starDensity * q.starMult) / 1000);
    const lm = this.getFocusedLandmark();

    return [
      { label: '当前区域', value: lm.name },
      { label: '距银心距离', value: `${(distKly * 0.1).toFixed(2)} 万光年`, accent: true },
      { label: '星系直径', value: '10.5 万光年' },
      { label: '渲染恒星数', value: `${starsK}k 颗` },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    const dist = Math.hypot(this.camera.worldEye[0], this.camera.worldEye[1], this.camera.worldEye[2]);
    const proximity = Math.max(0, Math.min(1, 1.0 - dist / 140.0));
    return {
      mass: 1.25 - proximity * 0.25,
      spin: 0.55,
      diskDensity: 0.65 + proximity * 0.4,
      jetIntensity: 0.15,
      camDist: 10.0 + (1.0 - proximity) * 20.0,
    };
  }
}
