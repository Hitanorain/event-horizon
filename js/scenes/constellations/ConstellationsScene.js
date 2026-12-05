// Interactive 3D Real-Sky Constellations Planetarium Scene
// Supports: Earth Sky-Dome Inspection, True 3D Light-Year Depth Morph,
// Middle-Mouse Pan, Smooth Focus onto any of 16 Constellations, and Scale Zoom-Out to Milky Way!

import { FULLSCREEN_VERT } from '../../shaders/common.js';
import { createProgram, cacheUniforms } from '../../postprocess.js';
import { vec3, v3Normalize, mat4Perspective, mat4LookAt, mat4Multiply, projectPoint } from '../../math.js';
import { CONSTELLATION_DEFAULT_STATE, CONSTELLATIONS, CONSTELLATION_BY_ID } from './data.js';
import {
  PLANETARIUM_SKY_FRAG,
  CONST_STAR_VERT,
  CONST_STAR_FRAG,
  CONST_LINE_VERT,
  CONST_LINE_FRAG,
} from './shaders.js';

const QUALITY_SCALE = {
  performance: { scale: 0.72, maxDpr: 1.0 },
  high:        { scale: 0.95, maxDpr: 1.5 },
  ultra:       { scale: 1.00, maxDpr: 2.0 },
};

// Map true light-year distance (8 .. 2600 ly) onto dramatic, inspectable 3D visual radius (26 .. 168)
function mapLightYears(ly) {
  return 22.0 + Math.log10(Math.max(ly, 5.0)) * 42.0;
}

export class ConstellationsScene {
  constructor(gl, canvas, postProcessor, onSelectChange, onScaleWarp = null) {
    this.id = 'constellations';
    this.gl = gl;
    this.canvas = canvas;
    this.post = postProcessor;
    this.onSelectChange = onSelectChange;
    this.onScaleWarp = onScaleWarp;

    this.state = { ...CONSTELLATION_DEFAULT_STATE };
    this.selectedId = 'orion';
    this.selectedIdx = 0;

    // Camera stands inside the sky dome looking out when starDepth = 0,
    // or orbits smoothly outward when user scrolls out / enables 3D Depth!
    this.lookTheta = 0;
    this.lookPhi = Math.PI * 0.5;
    this.targetLookTheta = 0;
    this.targetLookPhi = Math.PI * 0.5;

    this.fov = 52;
    this.targetFov = 52;
    // Orbit pull-back radius (0 = Earth observer at center of sky; >0 = 3D outside observer!)
    this.orbitDist = 0.0;
    this.targetOrbitDist = 0.0;
    this.panOffset = vec3(0, 0, 0);
    this.targetPanOffset = vec3(0, 0, 0);

    this.worldEye = vec3(0, 0, 0);
    this.basis = new Float32Array(9);
    this.viewMat = new Float32Array(16);
    this.projMat = new Float32Array(16);
    this.viewProj = new Float32Array(16);

    this.active = false;
    this.isDragging = false;
    this.dragMode = 'orbit';
    this.lastX = 0;
    this.lastY = 0;
    this.boundaryAccum = 0;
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
    this._createLabelsDOM();
    this.selectConstellation('orion', true);
  }

  _initGL() {
    const gl = this.gl;

    this.programs = {
      sky:  createProgram(gl, FULLSCREEN_VERT, PLANETARIUM_SKY_FRAG),
      star: createProgram(gl, CONST_STAR_VERT, CONST_STAR_FRAG),
      line: createProgram(gl, CONST_LINE_VERT, CONST_LINE_FRAG),
    };
    this.uniforms = {};
    for (const [k, p] of Object.entries(this.programs)) {
      this.uniforms[k] = cacheUniforms(gl, p);
    }

    // Build Constellation Bright Stars VAO & Stick-Figure Lines VAO
    const starDirs = [];
    const starInfos = [];
    const lineDirs = [];
    const lineMeta = [];

    CONSTELLATIONS.forEach((c, cIdx) => {
      for (const st of c.stars) {
        const d = st.dir;
        const r3d = mapLightYears(st.ly);
        starDirs.push(d[0], d[1], d[2]);
        starInfos.push(st.mag, st.temp, r3d, cIdx);
      }
      for (const [iA, iB] of c.lines) {
        const a = c.stars[iA];
        const b = c.stars[iB];
        if (!a || !b) continue;
        lineDirs.push(a.dir[0], a.dir[1], a.dir[2], b.dir[0], b.dir[1], b.dir[2]);
        lineMeta.push(mapLightYears(a.ly), cIdx, mapLightYears(b.ly), cIdx);
      }
    });

    this.starCount = starDirs.length / 3;
    this.starVao = gl.createVertexArray();
    gl.bindVertexArray(this.starVao);
    const sdBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sdBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(starDirs), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const siBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, siBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(starInfos), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

    this.lineVertexCount = lineDirs.length / 3;
    this.lineVao = gl.createVertexArray();
    gl.bindVertexArray(this.lineVao);
    const ldBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ldBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineDirs), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const lmBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, lmBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineMeta), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

    gl.bindVertexArray(null);
  }

  _createLabelsDOM() {
    this.labelLayer = document.getElementById('constellations-labels-layer');
    this.constLabelEls = new Map();
    this.starLabelEls = [];
    if (!this.labelLayer) return;
    this.labelLayer.innerHTML = '';

    CONSTELLATIONS.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'solar-label galaxy-label';
      const shortZh = c.name.replace(/\s*\([^)]*\)/, '');
      btn.innerHTML = `<span class="solar-label-dot"></span><span class="solar-label-text">${c.enName} · ${shortZh}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectConstellation(c.id);
      });
      this.labelLayer.appendChild(btn);
      this.constLabelEls.set(c.id, btn);
    });

    // Pool of 10 subtle bright-star name tags for the currently selected constellation
    for (let i = 0; i < 10; i++) {
      const span = document.createElement('div');
      span.className = 'const-star-tag';
      span.style.display = 'none';
      this.labelLayer.appendChild(span);
      this.starLabelEls.push(span);
    }
  }

  selectConstellation(id, instant = false) {
    const idx = CONSTELLATIONS.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const c = CONSTELLATIONS[idx];
    this.selectedId = id;
    this.selectedIdx = idx;
    this.targetPanOffset.fill(0);

    // Point camera look direction directly at c.centerDir!
    const [dx, dy, dz] = c.centerDir;
    const goalTheta = Math.atan2(dx, dz);
    const goalPhi = Math.acos(Math.max(-0.98, Math.min(0.98, dy)));

    if (instant) {
      this.lookTheta = this.targetLookTheta = goalTheta;
      this.lookPhi = this.targetLookPhi = goalPhi;
    } else {
      let diff = ((goalTheta - this.targetLookTheta + Math.PI) % (2 * Math.PI)) - Math.PI;
      if (diff < -Math.PI) diff += 2 * Math.PI;
      this.targetLookTheta += diff;
      this.targetLookPhi = goalPhi;
    }

    if (this.onSelectChange) this.onSelectChange(c);
  }

  getSelectedConstellation() {
    return CONSTELLATION_BY_ID[this.selectedId] || CONSTELLATIONS[0];
  }

  getConstellations() {
    return CONSTELLATIONS;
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
    if (this.labelLayer) {
      this.labelLayer.style.pointerEvents = 'none';
      this.labelLayer.style.display = 'block';
    }
    this.resize(window.innerWidth, window.innerHeight);
    if (this.onSelectChange) this.onSelectChange(this.getSelectedConstellation());
  }

  unmount() {
    if (this.active) {
      this.active = false;
      this.isDragging = false;
      this.boundaryAccum = 0;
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
    if (this.labelLayer) this.labelLayer.style.display = 'none';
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
      const panScale = Math.max(0.18, (this.orbitDist + 65) * 0.0014);
      const b = this.basis;
      this.targetPanOffset[0] += (-b[0] * dx + b[3] * dy) * panScale;
      this.targetPanOffset[1] += (-b[1] * dx + b[4] * dy) * panScale;
      this.targetPanOffset[2] += (-b[2] * dx + b[5] * dy) * panScale;
    } else {
      // Looking around the celestial sphere naturally follows drag direction
      const sens = 0.0038 * (this.fov / 52);
      this.targetLookTheta += dx * sens;
      this.targetLookPhi = Math.max(0.06, Math.min(Math.PI - 0.06, this.targetLookPhi - dy * sens));
    }
  }

  _onPointerUp() {
    this.isDragging = false;
  }

  _onWheel(e) {
    e.preventDefault();
    if (this.state.starDepth > 0.05) {
      // In 3D depth mode, wheel zooms orbital distance out/in across 3D starfield!
      const next = Math.max(0, Math.min(260, (this.targetOrbitDist + 10) * Math.exp(e.deltaY * 0.0011) - 10));
      if (next >= 258 && e.deltaY > 0 && this.onScaleWarp) {
        this.boundaryAccum += e.deltaY;
        if (this.boundaryAccum > 260) {
          this.boundaryAccum = 0;
          this.onScaleWarp('constellations', 'out', this.selectedId);
        }
        return;
      }
      this.boundaryAccum = 0;
      this.targetOrbitDist = next;
    } else {
      // In Earth Sky-Dome mode, wheel smoothly adjusts telescope FOV (20° zoom-in -> 85° wide sky)!
      const nextFov = this.targetFov * Math.exp(e.deltaY * 0.0009);
      if (nextFov > 84 && e.deltaY > 0 && this.onScaleWarp) {
        this.targetFov = 84;
        this.boundaryAccum += e.deltaY;
        if (this.boundaryAccum > 260) {
          this.boundaryAccum = 0;
          this.onScaleWarp('constellations', 'out', this.selectedId);
        }
        return;
      }
      this.boundaryAccum = 0;
      this.targetFov = Math.max(20, Math.min(84, nextFov));
    }
  }

  _onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  resetCamera() {
    this.targetFov = 52;
    this.targetOrbitDist = this.state.starDepth > 0.05 ? 95 : 0;
    this.targetPanOffset.fill(0);
    this.selectConstellation(this.selectedId);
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
    const rotSpd = 0.85 * wallDt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.targetLookTheta += rotSpd;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.targetLookTheta -= rotSpd;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
      this.targetLookPhi = Math.max(0.06, this.targetLookPhi - rotSpd * 0.8);
    }
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
      this.targetLookPhi = Math.min(Math.PI - 0.06, this.targetLookPhi + rotSpd * 0.8);
    }

    if (this.state.autoOrbit && !this.isDragging) {
      this.targetLookTheta -= this.state.autoOrbitSpeed * wallDt;
    }

    // When user drags 3D Depth slider up from 0, gently pull camera slightly off-center so 3D parallax is immediately dramatic!
    const min3dDist = this.state.starDepth * 78.0;
    if (this.targetOrbitDist < min3dDist && this.state.starDepth > 0.08) {
      this.targetOrbitDist = min3dDist;
    } else if (this.state.starDepth <= 0.02) {
      this.targetOrbitDist = 0.0;
    }

    const damp = 1.0 - Math.exp(-7.0 * wallDt);
    this.lookTheta += (this.targetLookTheta - this.lookTheta) * damp;
    this.lookPhi += (this.targetLookPhi - this.lookPhi) * damp;
    this.fov += (this.targetFov - this.fov) * damp;
    this.orbitDist += (this.targetOrbitDist - this.orbitDist) * damp;
    this.panOffset[0] += (this.targetPanOffset[0] - this.panOffset[0]) * damp;
    this.panOffset[1] += (this.targetPanOffset[1] - this.panOffset[1]) * damp;
    this.panOffset[2] += (this.targetPanOffset[2] - this.panOffset[2]) * damp;

    const sinPhi = Math.sin(this.lookPhi);
    const cosPhi = Math.cos(this.lookPhi);
    const sinTheta = Math.sin(this.lookTheta);
    const cosTheta = Math.cos(this.lookTheta);

    // Look direction vector
    const lx = sinPhi * sinTheta;
    const ly = cosPhi;
    const lz = sinPhi * cosTheta;

    // Eye sits at origin (Earth) when orbitDist = 0, or pulls back along -look + panOffset in 3D Depth mode
    const focusX = lx * 90 + this.panOffset[0];
    const focusY = ly * 90 + this.panOffset[1];
    const focusZ = lz * 90 + this.panOffset[2];

    this.worldEye[0] = -lx * this.orbitDist + this.panOffset[0];
    this.worldEye[1] = -ly * this.orbitDist + this.panOffset[1];
    this.worldEye[2] = -lz * this.orbitDist + this.panOffset[2];

    const aspect = this.canvas.width / Math.max(this.canvas.height, 1);
    mat4Perspective(this.projMat, (this.fov * Math.PI) / 180, aspect, 0.5, 1200.0);
    mat4LookAt(this.viewMat, this.worldEye, [focusX, focusY, focusZ], [0, 1, 0]);
    mat4Multiply(this.viewProj, this.projMat, this.viewMat);

    const fwd = v3Normalize(vec3(), [lx, ly, lz]);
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

    this._updateLabels();
  }

  _updateLabels() {
    if (!this.labelLayer) return;
    this.labelLayer.style.pointerEvents = 'none';
    const w = window.innerWidth;
    const h = window.innerHeight;
    const depth = this.state.starDepth;

    for (const c of CONSTELLATIONS) {
      const el = this.constLabelEls.get(c.id);
      if (!el) continue;
      if (!this.state.showLabels) {
        el.style.display = 'none';
        continue;
      }
      // Compute live centroid with current starDepth
      let cx = 0, cy = 0, cz = 0;
      for (const st of c.stars) {
        const r = 100.0 * (1 - depth) + mapLightYears(st.ly) * depth;
        cx += st.dir[0] * r;
        cy += st.dir[1] * r;
        cz += st.dir[2] * r;
      }
      const n = c.stars.length || 1;
      const proj = projectPoint([cx / n, cy / n + 4.5, cz / n], this.viewProj);
      if (!proj || proj.x < 0.04 || proj.x > 0.96 || proj.y < 0.08 || proj.y > 0.89) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'flex';
      el.style.transform = `translate3d(${(proj.x * w).toFixed(1)}px, ${(proj.y * h).toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.classList.toggle('is-focused', c.id === this.selectedId);
      el.classList.toggle('is-gold-node', c.id === this.selectedId);
    }

    // Named bright stars on the currently selected constellation (with simple overlap avoidance!)
    const sel = this.getSelectedConstellation();
    const placed = [];
    this.starLabelEls.forEach((el, idx) => {
      if (!this.state.showStarNames || !sel || idx >= sel.stars.length) {
        el.style.display = 'none';
        return;
      }
      const st = sel.stars[idx];
      const r = 100.0 * (1 - depth) + mapLightYears(st.ly) * depth;
      const proj = projectPoint([st.dir[0] * r, st.dir[1] * r, st.dir[2] * r], this.viewProj);
      if (!proj || proj.x < 0.03 || proj.x > 0.96 || proj.y < 0.08 || proj.y > 0.90) {
        el.style.display = 'none';
        return;
      }
      const sx = proj.x * w + 10;
      const sy = proj.y * h - 6;
      const collides = placed.some(([px, py]) => Math.abs(sx - px) < 42 && Math.abs(sy - py) < 16);
      if (collides) {
        el.style.display = 'none';
        return;
      }
      placed.push([sx, sy]);
      el.style.display = 'block';
      el.textContent = depth > 0.15 ? `${st.name} (${st.ly} ly)` : st.name;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    });
  }

  render(realTime) {
    const gl = this.gl;
    this.post.beginScenePass();

    gl.clearColor(0.003, 0.006, 0.014, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    // 1. Real-Sky Night Dome + J2000 Milky Way + Celestial Grid
    gl.disable(gl.BLEND);
    gl.useProgram(this.programs.sky);
    const su = this.uniforms.sky;
    gl.uniform2f(su.uResolution, this.post.renderWidth, this.post.renderHeight);
    gl.uniformMatrix3fv(su.uCamBasis, false, this.basis);
    gl.uniform1f(su.uTanHalfFov, Math.tan((this.fov * Math.PI) / 360));
    gl.uniform1f(su.uMilkyWayGlow, this.state.milkyWayGlow);
    gl.uniform1f(su.uShowGrid, this.state.showGrid ? 1.0 : 0.0);
    gl.bindVertexArray(this.post.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Constellation Stick-Figure Lines
    if (this.state.lineBrightness > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.programs.line);
      const lu = this.uniforms.line;
      gl.uniformMatrix4fv(lu.uViewProj, false, this.viewProj);
      gl.uniform1f(lu.uStarDepth, this.state.starDepth);
      gl.uniform1f(lu.uSelectedIdx, this.selectedIdx);
      gl.uniform1f(lu.uLineBrightness, this.state.lineBrightness);
      gl.bindVertexArray(this.lineVao);
      gl.drawArrays(gl.LINES, 0, this.lineVertexCount);
    }

    // 3. Constellation Bright Named Stars (Real Magnitudes & Spectral Colors!)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.programs.star);
    const stu = this.uniforms.star;
    gl.uniformMatrix4fv(stu.uViewProj, false, this.viewProj);
    gl.uniform3fv(stu.uCamPos, this.worldEye);
    gl.uniform1f(stu.uStarDepth, this.state.starDepth);
    gl.uniform1f(stu.uSelectedIdx, this.selectedIdx);
    gl.uniform1f(stu.uViewportHeight, this.post.renderHeight);
    gl.bindVertexArray(this.starVao);
    gl.drawArrays(gl.POINTS, 0, this.starCount);

    gl.disable(gl.BLEND);
    gl.depthMask(true);

    this.post.finishAndComposite(
      {
        exposure: this.state.exposure,
        bloomIntensity: this.state.bloomIntensity,
        anamorphicFlare: this.state.anamorphicFlare,
        chromaticAberration: this.state.chromaticAberration,
        filmGrain: this.state.filmGrain,
        bloomThreshold: 0.82,
      },
      realTime
    );
  }

  getTelemetry(fps) {
    const c = this.getSelectedConstellation();
    const depthPct = Math.round(this.state.starDepth * 100);
    return [
      { label: '当前星座', value: `${c.enName} · ${c.name.replace(/\s*\([^)]*\)/, '')}` },
      { label: '投影模式', value: depthPct > 5 ? `3D 实距 ${depthPct}%` : '地球天球视图', accent: depthPct > 5 },
      { label: '望远镜视场', value: `${this.fov.toFixed(0)}° FOV` },
      { label: '已收录星座', value: `${CONSTELLATIONS.length} 座` },
      { label: 'FPS', value: `${Math.round(fps)}` },
    ];
  }

  getAudioParams() {
    return {
      mass: 0.9,
      spin: 0.25,
      diskDensity: 0.35,
      jetIntensity: 0.0,
      camDist: 22.0,
    };
  }
}
