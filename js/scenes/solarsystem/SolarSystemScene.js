// Complete Solar System 3D Scene: Sun, 8 Planets, 8 Major Moons, Saturn/Uranus Rings,
// Instanced 3D Main Asteroid & Kuiper Belts, Interactive Ray-Picking & Zoom-to-Surface LOD!

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import {
  vec3,
  v3Sub,
  mat4FromTRS,
  projectPoint,
  intersectRaySphere,
} from '../../math.js';
import {
  SOLAR_DEFAULT_STATE,
  SOLAR_BODIES,
  BODY_BY_ID,
  PRIMARY_BODIES,
  getMoonsOf,
} from './data.js';
import {
  createSphereMesh,
  createRingMesh,
  createAsteroidBeltMesh,
  createOrbitCircle,
  createSolarProminencesMesh,
} from './geometry.js';
import {
  SKYBOX_FRAG,
  SUN_CORONA_VERT,
  SUN_CORONA_FRAG,
  PROMINENCE_VERT,
  PROMINENCE_FRAG,
  PLANET_VERT,
  PLANET_FRAG,
  ATMOS_VERT,
  ATMOS_FRAG,
  RING_VERT,
  RING_FRAG,
  ASTEROID_VERT,
  ASTEROID_FRAG,
  ORBIT_VERT,
  ORBIT_FRAG,
} from './shaders.js';
import { SolarSystemCamera } from './SolarSystemCamera.js';

const QUALITY_SCALE = {
  performance: { scale: 0.72, maxDpr: 1.0 },
  high:        { scale: 0.95, maxDpr: 1.5 },
  ultra:       { scale: 1.00, maxDpr: 2.0 },
};

export class SolarSystemScene {
  constructor(gl, canvas, postProcessor, onFocusChange, onScaleWarp = null) {
    this.id = 'solarsystem';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onFocusChange = onFocusChange;
    this.onScaleWarp = onScaleWarp;

    this.state = { ...SOLAR_DEFAULT_STATE };
    this.simTime = 18.0; // Start with pleasing planetary spread across the ecliptic
    this.focusedId = 'sun';
    this.isSurfaceView = false;

    this.camera = new SolarSystemCamera(
      canvas,
      (cx, cy) => this._handleCanvasPick(cx, cy),
      (dir) => { if (this.onScaleWarp) this.onScaleWarp('solarsystem', dir, this.focusedId); }
    );

    // Pre-allocated body world positions and angles
    this.bodyPos = {};
    this.bodySpin = {};
    for (const b of SOLAR_BODIES) {
      this.bodyPos[b.id] = vec3(0, 0, 0);
      this.bodySpin[b.id] = b.initialAngle;
    }

    this._initGL();
    this._createLabelsDOM();
    this._updateOrbits(0);
  }

  _initGL() {
    const gl = this.gl;

    // Compile shader programs
    this.programs = {
      skybox:     createProgram(gl, FULLSCREEN_VERT, SKYBOX_FRAG),
      corona:     createProgram(gl, SUN_CORONA_VERT, SUN_CORONA_FRAG),
      prominence: createProgram(gl, PROMINENCE_VERT, PROMINENCE_FRAG),
      planet:     createProgram(gl, PLANET_VERT, PLANET_FRAG),
      atmos:      createProgram(gl, ATMOS_VERT, ATMOS_FRAG),
      ring:       createProgram(gl, RING_VERT, RING_FRAG),
      asteroid:   createProgram(gl, ASTEROID_VERT, ASTEROID_FRAG),
      orbit:      createProgram(gl, ORBIT_VERT, ORBIT_FRAG),
    };

    this.uniforms = {};
    for (const [k, p] of Object.entries(this.programs)) {
      this.uniforms[k] = cacheUniforms(gl, p);
    }

    // Procedural geometries
    this.sphereMesh = createSphereMesh(gl, 64, 96);
    this.saturnRingMesh = createRingMesh(gl, 1.26, 2.56, 160);
    this.uranusRingMesh = createRingMesh(gl, 1.35, 1.94, 128);
    this.asteroidMesh = createAsteroidBeltMesh(gl, 3600);
    this.orbitMesh = createOrbitCircle(gl, 160);
    this.prominenceMesh = createSolarProminencesMesh(gl);

    // Quad VAO for Sun Corona billboard
    this.coronaVao = gl.createVertexArray();
    gl.bindVertexArray(this.coronaVao);
    const qBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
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
    this.labelLayer = document.getElementById('solar-labels-layer');
    this.labelEls = new Map();
    if (!this.labelLayer) return;
    this.labelLayer.innerHTML = '';

    for (const b of SOLAR_BODIES) {
      const btn = document.createElement('button');
      btn.className = `solar-label ${b.type === 'moon' ? 'is-moon' : ''}`;
      btn.innerHTML = `<span class="solar-label-dot"></span><span class="solar-label-text">${b.name}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.focusBody(b.id, false);
      });
      this.labelLayer.appendChild(btn);
      this.labelEls.set(b.id, btn);
    }
  }

  mount() {
    this.camera.attach();
    if (this.labelLayer) this.labelLayer.style.display = 'block';
    this.resize(window.innerWidth, window.innerHeight);
    if (this.onFocusChange) this.onFocusChange(this.focusedId, this.isSurfaceView);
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

  getScaledRadius(body) {
    if (body.id === 'sun') return body.radius * (0.88 + 0.12 * this.state.planetScale);
    return body.radius * this.state.planetScale;
  }

  focusBody(bodyId, surfaceSkim = false) {
    const body = BODY_BY_ID[bodyId];
    if (!body) return;
    this.focusedId = bodyId;
    this.isSurfaceView = surfaceSkim;

    const r = this.getScaledRadius(body);
    const pos = this.bodyPos[body.id];

    // Compute a dramatic ~40 deg sunlit three-quarter phase angle toward the Sun
    // so focusing ANY planet or zooming to its surface always showcases sunlit terrain + terminator!
    let sunPhaseTheta = null;
    if (body.id !== 'sun') {
      const toSunTheta = Math.atan2(-pos[0], -pos[2]);
      sunPhaseTheta = toSunTheta + (surfaceSkim ? 0.62 : 0.72);
    }

    if (surfaceSkim) {
      // Dramatic low-orbit surface inspection framing:
      // For the Sun, frame the full fiery disk + 3D limb prominence arches cleanly in viewport!
      const skimMult = body.id === 'sun' ? 3.55 : body.rings ? 3.05 : 2.32;
      this.camera.flyToDistance(r * skimMult, 1.30, sunPhaseTheta);
    } else if (body.id === 'sun') {
      // Solar System wide overview
      this.camera.flyToDistance(178.0, 1.06);
    } else if (body.rings) {
      // Wide enough to frame Saturn's or Uranus's full glowing rings!
      this.camera.flyToDistance(r * 5.0, 1.18, sunPhaseTheta);
    } else if (body.type === 'moon') {
      this.camera.flyToDistance(r * 3.3, 1.28, sunPhaseTheta);
    } else {
      this.camera.flyToDistance(r * 3.4, 1.26, sunPhaseTheta);
    }

    if (this.onFocusChange) this.onFocusChange(this.focusedId, this.isSurfaceView);
  }

  enterSystemOverview() {
    this.focusBody('sun', false);
  }

  enterSurfaceInspection() {
    this.focusBody(this.focusedId, true);
  }

  resetCamera() {
    if (this.focusedId === 'sun') {
      this.camera.flyToDistance(178.0, 1.06);
    } else {
      this.focusBody(this.focusedId, false);
    }
  }

  _handleCanvasPick(clientX, clientY) {
    const { origin, dir } = this.camera.getPickRay(clientX, clientY);
    let bestBody = null;
    let bestDist = Infinity;

    for (const b of SOLAR_BODIES) {
      const pos = this.bodyPos[b.id];
      const r = this.getScaledRadius(b);
      // Slightly generous picking hitbox for distant small planets
      const distToCam = Math.hypot(pos[0] - origin[0], pos[1] - origin[1], pos[2] - origin[2]);
      const pickR = Math.max(r * 1.15, distToCam * 0.022);
      const t = intersectRaySphere(origin, dir, pos, pickR);
      if (t > 0 && t < bestDist) {
        bestDist = t;
        bestBody = b;
      }
    }

    if (bestBody) {
      // Clicking an already-focused body zooms right into its low-orbit surface simulation!
      const alreadyFocused = bestBody.id === this.focusedId && bestBody.id !== 'sun';
      this.focusBody(bestBody.id, alreadyFocused);
    }
  }

  _updateOrbits(dt) {
    if (!this.state.paused) {
      this.simTime += dt * this.state.timeScale;
    }

    // First compute primary planets around Sun (origin)
    for (const b of SOLAR_BODIES) {
      if (b.id === 'sun') {
        this.bodyPos.sun[0] = 0;
        this.bodyPos.sun[1] = 0;
        this.bodyPos.sun[2] = 0;
        this.bodySpin.sun = this.simTime * b.rotationSpeed;
      } else if (b.parent === 'sun') {
        const ang = b.initialAngle + this.simTime * b.orbitSpeed;
        const r = b.orbitRadius;
        const inc = b.orbitInc;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        this.bodyPos[b.id][0] = ca * Math.cos(inc) * r;
        this.bodyPos[b.id][1] = ca * Math.sin(inc) * r;
        this.bodyPos[b.id][2] = sa * r;
        this.bodySpin[b.id] = b.initialAngle + this.simTime * b.rotationSpeed;
      }
    }

    // Then compute moons around their parent planet
    for (const b of SOLAR_BODIES) {
      if (b.type === 'moon') {
        const parentPos = this.bodyPos[b.parent];
        const ang = b.initialAngle + this.simTime * b.orbitSpeed;
        // Scale moon orbital distance gently if planetScale > 1 so moons never clip into parent
        const r = b.orbitRadius * Math.max(1.0, this.state.planetScale * 0.92);
        const inc = b.orbitInc;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        this.bodyPos[b.id][0] = parentPos[0] + ca * Math.cos(inc) * r;
        this.bodyPos[b.id][1] = parentPos[1] + ca * Math.sin(inc) * r;
        this.bodyPos[b.id][2] = parentPos[2] + sa * r;
        this.bodySpin[b.id] = ang + Math.PI; // Tidally locked
      }
    }
  }

  update(rawDt, wallDt) {
    this._updateOrbits(rawDt);

    const focusedBody = BODY_BY_ID[this.focusedId] || BODY_BY_ID.sun;
    const targetPos = this.bodyPos[focusedBody.id];
    const r = this.getScaledRadius(focusedBody);
    const aspect = this.canvas.width / Math.max(this.canvas.height, 1);

    this.camera.update(wallDt, this.state, targetPos, r, aspect);

    // Detect if user zoomed close enough to trigger Surface Inspection mode automatically
    const ratio = this.camera.distance / Math.max(r, 0.1);
    const nowSurface = ratio < (focusedBody.id === 'sun' ? 4.4 : focusedBody.rings ? 3.4 : 2.8);
    if (nowSurface !== this.isSurfaceView) {
      this.isSurfaceView = nowSurface;
      if (this.onFocusChange) this.onFocusChange(this.focusedId, this.isSurfaceView);
    }

    this._updateLabels();
  }

  _updateLabels() {
    if (!this.labelLayer) return;
    const show = this.state.showLabels;
    // Keep container pointer-events ALWAYS 'none' so mouse drag & wheel pass through to the WebGL canvas!
    this.labelLayer.style.pointerEvents = 'none';
    this.labelLayer.style.display = show ? 'block' : 'none';
    if (!show) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const focused = BODY_BY_ID[this.focusedId];
    const activeParent = focused.type === 'moon' ? focused.parent : focused.id;

    for (const b of SOLAR_BODIES) {
      const el = this.labelEls.get(b.id);
      if (!el) continue;

      // Show moons only when focusing their parent planet or sibling moon, or very close
      if (b.type === 'moon' && b.parent !== activeParent) {
        el.style.display = 'none';
        continue;
      }

      // Hide label of the currently close-up inspected body so it never obscures surface details
      if (b.id === this.focusedId && this.isSurfaceView) {
        el.style.display = 'none';
        continue;
      }

      const pos = this.bodyPos[b.id];
      const r = this.getScaledRadius(b);
      const proj = projectPoint([pos[0], pos[1] + r * 1.25, pos[2]], this.camera.viewProj);
      if (!proj || proj.x < 0.03 || proj.x > 0.97 || proj.y < 0.06 || proj.y > 0.92) {
        el.style.display = 'none';
        continue;
      }

      el.style.display = 'flex';
      el.style.transform = `translate3d(${(proj.x * w).toFixed(1)}px, ${(proj.y * h).toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.classList.toggle('is-focused', b.id === this.focusedId);
    }
  }

  render(realTime) {
    const gl = this.gl;
    this.post.beginScenePass();

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const camEye = this.camera.worldEye;
    const relVP = this.camera.relViewProj;
    const sunRelPos = v3Sub(vec3(), this.bodyPos.sun, camEye);

    // -------------------------------------------------------------------------
    // 1. Deep-Space Cubed-Sphere Skybox & Milky Way
    // -------------------------------------------------------------------------
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    gl.useProgram(this.programs.skybox);
    gl.uniform2f(this.uniforms.skybox.uResolution, this.post.renderWidth, this.post.renderHeight);
    gl.uniformMatrix3fv(this.uniforms.skybox.uCamBasis, false, this.camera.basis);
    gl.uniform1f(this.uniforms.skybox.uTanHalfFov, Math.tan((this.camera.fov * Math.PI) / 360));
    gl.bindVertexArray(this.post.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -------------------------------------------------------------------------
    // 2. Orbital Trajectory Lines (subtle translucent sci-fi rings)
    // -------------------------------------------------------------------------
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    if (this.state.showOrbits) {
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.programs.orbit);
      gl.uniformMatrix4fv(this.uniforms.orbit.uViewProj, false, relVP);
      gl.bindVertexArray(this.orbitMesh.vao);

      const focused = BODY_BY_ID[this.focusedId];
      const activeParent = focused.type === 'moon' ? focused.parent : focused.id;
      const model = new Float32Array(16);

      for (const b of SOLAR_BODIES) {
        if (!b.parent) continue;
        if (b.type === 'moon' && b.parent !== activeParent) continue;

        const parentPos = this.bodyPos[b.parent];
        const relParent = v3Sub(vec3(), parentPos, camEye);
        const r = b.type === 'moon'
          ? b.orbitRadius * Math.max(1.0, this.state.planetScale * 0.92)
          : b.orbitRadius;

        mat4FromTRS(model, relParent, 0, b.orbitInc, r);
        gl.uniformMatrix4fv(this.uniforms.orbit.uModel, false, model);
        const col = b.orbitColor || [0.5, 0.7, 0.9];
        gl.uniform3f(this.uniforms.orbit.uColor, col[0], col[1], col[2]);
        const alpha = b.id === this.focusedId ? 0.52 : (b.type === 'moon' ? 0.28 : 0.20);
        gl.uniform1f(this.uniforms.orbit.uAlpha, alpha);
        gl.drawArrays(gl.LINE_STRIP, 0, this.orbitMesh.vertexCount);
      }
      gl.disable(gl.BLEND);
    }

    // -------------------------------------------------------------------------
    // 3. Instanced 3D Main Asteroid Belt & Kuiper Belt
    // -------------------------------------------------------------------------
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    const astCount = Math.floor(this.asteroidMesh.maxCount * Math.max(0, Math.min(1, this.state.asteroidDensity)));
    if (astCount > 0) {
      gl.useProgram(this.programs.asteroid);
      const au = this.uniforms.asteroid;
      gl.uniformMatrix4fv(au.uViewProj, false, relVP);
      gl.uniform3fv(au.uCamOrigin, camEye);
      gl.uniform3fv(au.uSunRelPos, sunRelPos);
      gl.uniform1f(au.uTime, this.simTime);

      gl.bindVertexArray(this.asteroidMesh.vao);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        this.asteroidMesh.indexCount,
        gl.UNSIGNED_SHORT,
        0,
        astCount
      );
    }

    // -------------------------------------------------------------------------
    // 4. Sun, 8 Planets & 8 Major Moons (17-Archetype Procedural Surface LOD)
    // -------------------------------------------------------------------------
    gl.useProgram(this.programs.planet);
    const pu = this.uniforms.planet;
    gl.uniformMatrix4fv(pu.uViewProj, false, relVP);
    gl.uniform3fv(pu.uSunRelPos, sunRelPos);
    gl.uniform3f(pu.uCamRelPos, 0, 0, 0);
    gl.uniform1f(pu.uTime, this.simTime);
    gl.uniform1f(pu.uCloudSpeed, this.state.cloudSpeed);
    gl.uniform1f(pu.uSurfaceDetail, this.state.surfaceDetail);
    gl.uniform1f(pu.uAtmosphereGlow, this.state.atmosphereGlow);
    gl.uniform1f(pu.uSolarActivity, this.state.solarActivity);

    gl.bindVertexArray(this.sphereMesh.vao);
    const modelMat = new Float32Array(16);
    const normalMat = new Float32Array(9);

    for (const b of SOLAR_BODIES) {
      const worldP = this.bodyPos[b.id];
      const relP = v3Sub(vec3(), worldP, camEye);
      const r = this.getScaledRadius(b);
      const distToCam = Math.hypot(relP[0], relP[1], relP[2]);

      mat4FromTRS(modelMat, relP, this.bodySpin[b.id], b.axialTilt, r);
      // Extract orthonormal 3x3 rotation part for normal transform
      const invR = 1.0 / Math.max(r, 1e-5);
      normalMat[0] = modelMat[0] * invR; normalMat[1] = modelMat[1] * invR; normalMat[2] = modelMat[2] * invR;
      normalMat[3] = modelMat[4] * invR; normalMat[4] = modelMat[5] * invR; normalMat[5] = modelMat[6] * invR;
      normalMat[6] = modelMat[8] * invR; normalMat[7] = modelMat[9] * invR; normalMat[8] = modelMat[10] * invR;

      gl.uniformMatrix4fv(pu.uModel, false, modelMat);
      gl.uniformMatrix3fv(pu.uNormalMat, false, normalMat);
      gl.uniform1i(pu.uSurfaceId, b.surfaceId);
      gl.uniform3fv(pu.uBodyRelPos, relP);
      gl.uniform1f(pu.uBodyRadius, r);
      gl.uniform1f(pu.uCamDistRatio, distToCam / Math.max(r, 0.01));

      // Saturn ring shadow on Saturn cloud tops
      if (b.rings && b.rings.type === 0) {
        gl.uniform1f(pu.uHasRingShadow, 1.0);
        // Planet's tilted +Y axis is column 1 of normalMat
        gl.uniform3f(pu.uRingNormal, normalMat[3], normalMat[4], normalMat[5]);
        gl.uniform1f(pu.uRingInner, r * 1.26);
        gl.uniform1f(pu.uRingOuter, r * 2.56);
      } else {
        gl.uniform1f(pu.uHasRingShadow, 0.0);
      }

      // Parent planet eclipse shadow on moons
      if (b.type === 'moon') {
        const parentBody = BODY_BY_ID[b.parent];
        const parentRel = v3Sub(vec3(), this.bodyPos[b.parent], camEye);
        gl.uniform1f(pu.uHasParentShadow, 1.0);
        gl.uniform3fv(pu.uParentRelPos, parentRel);
        gl.uniform1f(pu.uParentRadius, this.getScaledRadius(parentBody));
      } else {
        gl.uniform1f(pu.uHasParentShadow, 0.0);
      }

      gl.drawElements(gl.TRIANGLES, this.sphereMesh.indexCount, this.sphereMesh.indexType, 0);
    }

    // -------------------------------------------------------------------------
    // 5. Outer Atmospheric Rayleigh/Mie Scattering Shells (Additive Back-Face)
    // -------------------------------------------------------------------------
    if (this.state.atmosphereGlow > 0.01) {
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT); // Back-face halo around limb!

      gl.useProgram(this.programs.atmos);
      const atu = this.uniforms.atmos;
      gl.uniformMatrix4fv(atu.uViewProj, false, relVP);
      gl.uniform3fv(atu.uSunRelPos, sunRelPos);
      gl.uniform3f(atu.uCamRelPos, 0, 0, 0);

      gl.bindVertexArray(this.sphereMesh.vao);
      for (const b of SOLAR_BODIES) {
        if (b.id === 'sun' || !b.atmosStrength || b.atmosStrength <= 0.01) continue;
        const relP = v3Sub(vec3(), this.bodyPos[b.id], camEye);
        const r = this.getScaledRadius(b) * 1.075;
        mat4FromTRS(modelMat, relP, 0, b.axialTilt, r);
        const invR = 1.0 / Math.max(r, 1e-5);
        normalMat[0] = modelMat[0] * invR; normalMat[1] = modelMat[1] * invR; normalMat[2] = modelMat[2] * invR;
        normalMat[3] = modelMat[4] * invR; normalMat[4] = modelMat[5] * invR; normalMat[5] = modelMat[6] * invR;
        normalMat[6] = modelMat[8] * invR; normalMat[7] = modelMat[9] * invR; normalMat[8] = modelMat[10] * invR;

        gl.uniformMatrix4fv(atu.uModel, false, modelMat);
        gl.uniformMatrix3fv(atu.uNormalMat, false, normalMat);
        gl.uniform3f(atu.uAtmosColor, b.atmosColor[0], b.atmosColor[1], b.atmosColor[2]);
        gl.uniform1f(atu.uAtmosStrength, b.atmosStrength * this.state.atmosphereGlow);

        gl.drawElements(gl.TRIANGLES, this.sphereMesh.indexCount, this.sphereMesh.indexType, 0);
      }
      gl.cullFace(gl.BACK);
    }

    // -------------------------------------------------------------------------
    // 6. Planetary Ring Systems (Saturn & Uranus, Double-Sided Alpha Blend)
    // -------------------------------------------------------------------------
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.programs.ring);
    const ru = this.uniforms.ring;
    gl.uniformMatrix4fv(ru.uViewProj, false, relVP);
    gl.uniform3fv(ru.uSunRelPos, sunRelPos);
    gl.uniform3f(ru.uCamRelPos, 0, 0, 0);

    for (const b of SOLAR_BODIES) {
      if (!b.rings) continue;
      const relP = v3Sub(vec3(), this.bodyPos[b.id], camEye);
      const r = this.getScaledRadius(b);
      mat4FromTRS(modelMat, relP, 0, b.axialTilt, r);

      gl.uniformMatrix4fv(ru.uModel, false, modelMat);
      gl.uniform1i(ru.uRingType, b.rings.type);
      gl.uniform3fv(ru.uBodyRelPos, relP);
      gl.uniform1f(ru.uBodyRadius, r);

      const mesh = b.rings.type === 0 ? this.saturnRingMesh : this.uranusRingMesh;
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
    }

    // -------------------------------------------------------------------------
    // 7. 3D Solar Prominence Magnetic Loops & Eruptive Fire Tongues (Additive)
    // -------------------------------------------------------------------------
    const sunBody = BODY_BY_ID.sun;
    const sunR = this.getScaledRadius(sunBody);
    if (this.state.solarActivity > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      gl.useProgram(this.programs.prominence);
      const pru = this.uniforms.prominence;
      mat4FromTRS(modelMat, sunRelPos, this.bodySpin.sun, sunBody.axialTilt, sunR);
      gl.uniformMatrix4fv(pru.uModel, false, modelMat);
      gl.uniformMatrix4fv(pru.uViewProj, false, relVP);
      gl.uniform1f(pru.uTime, realTime);
      gl.uniform1f(pru.uSolarActivity, this.state.solarActivity);

      gl.bindVertexArray(this.prominenceMesh.vao);
      gl.drawElements(gl.TRIANGLES, this.prominenceMesh.indexCount, this.prominenceMesh.indexType, 0);
    }

    // -------------------------------------------------------------------------
    // 8. Tight, Restrained Volumetric Sun Corona & Chromosphere Spicule Halo
    // -------------------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.useProgram(this.programs.corona);
    const cu = this.uniforms.corona;
    const coronaR = sunR * 2.15; // Tightly hugs Sun — leaves Mercury & inner planets crystal clear!
    const basis = this.camera.basis;

    gl.uniformMatrix4fv(cu.uViewProj, false, relVP);
    gl.uniform3fv(cu.uSunRelPos, sunRelPos);
    gl.uniform3f(cu.uCamRight, basis[0], basis[1], basis[2]);
    gl.uniform3f(cu.uCamUp, basis[3], basis[4], basis[5]);
    gl.uniform1f(cu.uCoronaRadius, coronaR);
    gl.uniform1f(cu.uTime, realTime);
    gl.uniform1f(cu.uInnerRatio, sunR / coronaR);
    gl.uniform1f(cu.uCoronaStrength, this.state.sunCorona);
    gl.uniform1f(cu.uSolarActivity, this.state.solarActivity);

    gl.bindVertexArray(this.coronaVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // -------------------------------------------------------------------------
    // 9. Shared Cinematic HDR Bloom + Anamorphic Flare + ACES Filmic Composite
    // -------------------------------------------------------------------------
    this.post.finishAndComposite(
      {
        exposure: this.state.exposure,
        bloomIntensity: this.state.bloomIntensity,
        anamorphicFlare: this.state.anamorphicFlare,
        chromaticAberration: this.state.chromaticAberration,
        filmGrain: this.state.filmGrain,
        bloomThreshold: 1.18,
      },
      realTime
    );
  }

  getTelemetry(fps) {
    const body = BODY_BY_ID[this.focusedId] || BODY_BY_ID.sun;
    const r = this.getScaledRadius(body);
    const distRatio = Math.max(1.01, this.camera.distance / Math.max(r, 0.01));
    const altKm = Math.round((distRatio - 1.0) * body.realRadiusKm);
    const altStr = altKm >= 1000000
      ? `${(altKm / 1000000).toFixed(2)}M km`
      : altKm >= 10000
        ? `${Math.round(altKm / 1000).toLocaleString()}k km`
        : `${altKm.toLocaleString()} km`;

    return [
      { label: '当前聚焦', value: `${body.name} · ${body.enName}` },
      { label: '表面海拔', value: altStr, accent: this.isSurfaceView },
      { label: '表面重力', value: body.facts.gravity },
      { label: '日距 / 周期', value: body.facts.distance },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getFocusedBodyInfo() {
    const body = BODY_BY_ID[this.focusedId] || BODY_BY_ID.sun;
    const moons = getMoonsOf(body.type === 'moon' ? body.parent : body.id);
    return {
      body,
      moons,
      isSurfaceView: this.isSurfaceView,
      parentBody: body.parent && body.parent !== 'sun' ? BODY_BY_ID[body.parent] : null,
    };
  }

  getPrimaryBodies() {
    return PRIMARY_BODIES;
  }

  getAudioParams() {
    const body = BODY_BY_ID[this.focusedId] || BODY_BY_ID.sun;
    const r = this.getScaledRadius(body);
    const proximity = Math.max(0, Math.min(1, 1.0 - (this.camera.distance / Math.max(r, 0.1) - 1.3) / 14.0));
    return {
      mass: body.id === 'sun' ? 1.4 : 0.75 + proximity * 0.4,
      spin: 0.4,
      diskDensity: 0.45 + proximity * 0.4,
      jetIntensity: body.id === 'sun' ? 0.4 : 0.0,
      camDist: 10.0 + (1.0 - proximity) * 18.0,
    };
  }
}
