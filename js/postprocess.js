// Shared WebGL2 Multi-Pass HDR Post-Processing Pipeline
// Used across all Cosmic Observatory scenes (Event Horizon, Solar System, and future wonders)

import { FULLSCREEN_VERT } from './shaders/common.js';
import {
  BRIGHT_EXTRACT_FRAG,
  BLUR_DOWN_FRAG,
  BLUR_UP_FRAG,
  ANAMORPHIC_FRAG,
  COMPOSITE_FRAG,
} from './shaders/postprocess.frag.js';

export function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error:\n${log}`);
  }
  return shader;
}

export function createProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error:\n${log}`);
  }
  return prog;
}

export function cacheUniforms(gl, program) {
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  const map = {};
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) {
      map[info.name] = gl.getUniformLocation(program, info.name);
    }
  }
  return map;
}

export class HDRPostProcessor {
  constructor(gl) {
    this.gl = gl;
    this.hasFloatFbo = !!gl.getExtension('EXT_color_buffer_float');
    this.hasHalfFloatFbo = this.hasFloatFbo || !!gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');

    this.quadVao = gl.createVertexArray();

    this.programs = {
      bright:     createProgram(gl, FULLSCREEN_VERT, BRIGHT_EXTRACT_FRAG),
      blurDown:   createProgram(gl, FULLSCREEN_VERT, BLUR_DOWN_FRAG),
      blurUp:     createProgram(gl, FULLSCREEN_VERT, BLUR_UP_FRAG),
      anamorphic: createProgram(gl, FULLSCREEN_VERT, ANAMORPHIC_FRAG),
      composite:  createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG),
    };

    this.uniforms = {};
    for (const [name, prog] of Object.entries(this.programs)) {
      this.uniforms[name] = cacheUniforms(gl, prog);
    }

    this.sceneFbo = null;
    this.bloomDown = [];
    this.bloomUp = [];
    this.anamorphicFbo = null;

    this.renderWidth = 1;
    this.renderHeight = 1;
    this.displayWidth = 1;
    this.displayHeight = 1;
  }

  _createTarget(width, height, withDepth = false) {
    const gl = this.gl;
    const w = Math.max(2, Math.floor(width));
    const h = Math.max(2, Math.floor(height));

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const internalFormat = this.hasHalfFloatFbo ? gl.RGBA16F : gl.RGBA8;
    const type = this.hasHalfFloatFbo ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    let depthRb = null;
    if (withDepth) {
      depthRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return { fbo, tex, depthRb, width: w, height: h };
  }

  _disposeTarget(rt) {
    if (!rt) return;
    const gl = this.gl;
    gl.deleteFramebuffer(rt.fbo);
    gl.deleteTexture(rt.tex);
    if (rt.depthRb) gl.deleteRenderbuffer(rt.depthRb);
  }

  disposeTargets() {
    this._disposeTarget(this.sceneFbo);
    this._disposeTarget(this.anamorphicFbo);
    for (const rt of this.bloomDown) this._disposeTarget(rt);
    for (const rt of this.bloomUp) this._disposeTarget(rt);
    this.sceneFbo = null;
    this.anamorphicFbo = null;
    this.bloomDown = [];
    this.bloomUp = [];
  }

  resize(renderW, renderH, displayW, displayH) {
    const rw = Math.max(2, Math.floor(renderW));
    const rh = Math.max(2, Math.floor(renderH));
    const dw = Math.max(2, Math.floor(displayW));
    const dh = Math.max(2, Math.floor(displayH));

    if (
      this.sceneFbo &&
      this.renderWidth === rw &&
      this.renderHeight === rh &&
      this.displayWidth === dw &&
      this.displayHeight === dh
    ) {
      return;
    }

    this.renderWidth = rw;
    this.renderHeight = rh;
    this.displayWidth = dw;
    this.displayHeight = dh;

    this.disposeTargets();

    // Primary HDR target WITH 24-bit depth buffer so both raytracing and 3D scenes share it seamlessly
    this.sceneFbo = this._createTarget(rw, rh, true);

    let bw = Math.max(2, Math.floor(rw * 0.5));
    let bh = Math.max(2, Math.floor(rh * 0.5));
    for (let i = 0; i < 5; i++) {
      this.bloomDown.push(this._createTarget(bw, bh, false));
      if (i < 4) this.bloomUp.push(this._createTarget(bw, bh, false));
      bw = Math.max(2, Math.floor(bw * 0.5));
      bh = Math.max(2, Math.floor(bh * 0.5));
    }

    this.anamorphicFbo = this._createTarget(
      Math.max(2, Math.floor(rw * 0.25)),
      Math.max(2, Math.floor(rh * 0.25)),
      false
    );
  }

  beginScenePass() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo.fbo);
    gl.viewport(0, 0, this.sceneFbo.width, this.sceneFbo.height);
  }

  _bindTex(unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  _drawQuad() {
    const gl = this.gl;
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  finishAndComposite(optics, realTime) {
    const gl = this.gl;
    if (!this.sceneFbo) return;

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);

    // Bright extract
    const b0 = this.bloomDown[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, b0.fbo);
    gl.viewport(0, 0, b0.width, b0.height);
    gl.useProgram(this.programs.bright);
    this._bindTex(0, this.sceneFbo.tex);
    gl.uniform1i(this.uniforms.bright.uTexture, 0);
    gl.uniform2f(this.uniforms.bright.uTexelSize, 1.0 / this.sceneFbo.width, 1.0 / this.sceneFbo.height);
    gl.uniform1f(this.uniforms.bright.uThreshold, optics.bloomThreshold ?? 0.72);
    this._drawQuad();

    // Downsample pyramid
    gl.useProgram(this.programs.blurDown);
    for (let i = 1; i < this.bloomDown.length; i++) {
      const src = this.bloomDown[i - 1];
      const dst = this.bloomDown[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      this._bindTex(0, src.tex);
      gl.uniform1i(this.uniforms.blurDown.uTexture, 0);
      gl.uniform2f(this.uniforms.blurDown.uTexelSize, 1.0 / src.width, 1.0 / src.height);
      this._drawQuad();
    }

    // Tent upsample pyramid
    gl.useProgram(this.programs.blurUp);
    for (let i = this.bloomUp.length - 1; i >= 0; i--) {
      const lowSrc = (i === this.bloomUp.length - 1) ? this.bloomDown[i + 1] : this.bloomUp[i + 1];
      const highAdd = this.bloomDown[i];
      const dst = this.bloomUp[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      this._bindTex(0, lowSrc.tex);
      this._bindTex(1, highAdd.tex);
      gl.uniform1i(this.uniforms.blurUp.uTexture, 0);
      gl.uniform1i(this.uniforms.blurUp.uAddTexture, 1);
      gl.uniform2f(this.uniforms.blurUp.uTexelSize, 1.0 / lowSrc.width, 1.0 / lowSrc.height);
      gl.uniform1f(this.uniforms.blurUp.uSpread, 1.15);
      this._drawQuad();
    }

    // Horizontal anamorphic streak
    const anaSrc = this.bloomDown[1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.anamorphicFbo.fbo);
    gl.viewport(0, 0, this.anamorphicFbo.width, this.anamorphicFbo.height);
    gl.useProgram(this.programs.anamorphic);
    this._bindTex(0, anaSrc.tex);
    gl.uniform1i(this.uniforms.anamorphic.uTexture, 0);
    gl.uniform2f(this.uniforms.anamorphic.uTexelSize, 1.0 / anaSrc.width, 1.0 / anaSrc.height);
    gl.uniform1f(this.uniforms.anamorphic.uStretch, 4.2);
    this._drawQuad();

    // Final ACES Filmic composite
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.displayWidth, this.displayHeight);
    gl.useProgram(this.programs.composite);

    const cu = this.uniforms.composite;
    this._bindTex(0, this.sceneFbo.tex);
    this._bindTex(1, this.bloomUp[0].tex);
    this._bindTex(2, this.anamorphicFbo.tex);
    gl.uniform1i(cu.uSceneTex, 0);
    gl.uniform1i(cu.uBloomTex, 1);
    gl.uniform1i(cu.uAnamorphicTex, 2);

    gl.uniform1f(cu.uExposure, optics.exposure ?? 1.02);
    gl.uniform1f(cu.uBloomIntensity, optics.bloomIntensity ?? 0.70);
    gl.uniform1f(cu.uAnamorphicIntensity, optics.anamorphicFlare ?? 0.65);
    gl.uniform1f(cu.uChromaticAberration, optics.chromaticAberration ?? 0.20);
    gl.uniform1f(cu.uFilmGrain, optics.filmGrain ?? 0.12);
    gl.uniform1f(cu.uTime, realTime);

    this._drawQuad();
  }
}
