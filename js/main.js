// Cosmic Observatory - Multi-Scene Orchestrator (Event Horizon Black Hole + Solar System + Future Atlas)

import { HDRPostProcessor } from './postprocess.js';
import { BlackHoleScene } from './scenes/blackhole/BlackHoleScene.js';
import { SolarSystemScene } from './scenes/solarsystem/SolarSystemScene.js';
import { GalaxyScene } from './scenes/galaxy/GalaxyScene.js';
import { UniverseScene } from './scenes/universe/UniverseScene.js';
import { CosmicAudio } from './audio.js';
import { UIController } from './ui.js';

function boot() {
  const canvas = document.getElementById('gl-canvas');
  const errorOverlay = document.getElementById('error-overlay');

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });

  if (!gl) {
    if (errorOverlay) {
      errorOverlay.textContent = '无法初始化 WebGL2 上下文，请使用支持 WebGL2 的现代浏览器。';
      errorOverlay.style.display = 'flex';
    }
    return;
  }

  let post;
  let scenes;
  try {
    post = new HDRPostProcessor(gl);
    scenes = {
      blackhole: new BlackHoleScene(gl, canvas, post, () => ui && ui.syncFromState()),
      solarsystem: new SolarSystemScene(gl, canvas, post, () => {
        if (ui && activeSceneId === 'solarsystem') {
          ui.updateSolarFocusUI(scenes.solarsystem.getFocusedBodyInfo());
        }
      }),
      galaxy: new GalaxyScene(gl, canvas, post, (lm) => {
        if (ui && activeSceneId === 'galaxy') {
          ui.updateGalaxyLandmarkUI(lm);
        }
      }),
      universe: new UniverseScene(gl, canvas, post, (st) => {
        if (ui && activeSceneId === 'universe') {
          ui.updateUniverseStopUI(st);
        }
      }),
    };
  } catch (err) {
    console.error(err);
    if (errorOverlay) {
      errorOverlay.textContent = `着色器初始化失败：${err.message}`;
      errorOverlay.style.display = 'flex';
    }
    return;
  }

  const audio = new CosmicAudio();
  let activeSceneId = 'blackhole';
  let activeScene = scenes[activeSceneId];

  const ui = new UIController({
    onSwitchScene(sceneId) {
      if (!scenes[sceneId] || sceneId === activeSceneId) return;
      activeScene.unmount();
      activeSceneId = sceneId;
      activeScene = scenes[sceneId];
      activeScene.mount();
      ui.bindScene(sceneId, activeScene);
    },

    onSelectBlackHolePreset(presetId) {
      if (activeSceneId === 'blackhole') {
        scenes.blackhole.selectPreset(presetId);
      }
    },

    onFocusSolarBody(bodyId, forceSurface = undefined) {
      if (activeSceneId !== 'solarsystem') return;
      const s = scenes.solarsystem;
      const skim = forceSurface !== undefined
        ? forceSurface
        : (s.focusedId === bodyId && bodyId !== 'sun' && !s.isSurfaceView);
      s.focusBody(bodyId, skim);
    },

    onFocusGalaxyLandmark(landmarkId) {
      if (activeSceneId !== 'galaxy') return;
      scenes.galaxy.focusLandmark(landmarkId);
    },

    onFocusUniverseStop(stopId) {
      if (activeSceneId !== 'universe') return;
      scenes.universe.focusStop(stopId);
    },

    onParamChange() {
      if (activeSceneId === 'blackhole') {
        scenes.blackhole.cancelTween();
      }
    },

    onQualityChange() {
      activeScene.resize(window.innerWidth, window.innerHeight);
    },

    onSpecialAction(action) {
      if (action === 'alignEinstein' && activeSceneId === 'blackhole') {
        scenes.blackhole.alignCameraToGalaxy();
        ui.syncFromState();
      } else if (action === 'solarOverview') {
        if (activeSceneId === 'solarsystem') scenes.solarsystem.enterSystemOverview();
        else if (activeSceneId === 'galaxy') scenes.galaxy.focusLandmark('overview');
        else if (activeSceneId === 'universe') scenes.universe.focusStop('cosmicweb');
      } else if (action === 'surfaceSkim') {
        if (activeSceneId === 'solarsystem') scenes.solarsystem.enterSurfaceInspection();
        else if (activeSceneId === 'galaxy') scenes.galaxy.focusLandmark('solar');
        else if (activeSceneId === 'universe') scenes.universe.focusStop('localgroup');
      } else if (action === 'galaxySolar' && activeSceneId === 'galaxy') {
        scenes.galaxy.focusLandmark('solar');
      } else if (action === 'uniLaniakea' && activeSceneId === 'universe') {
        scenes.universe.focusStop('laniakea');
      }
    },

    onToggleAudio() {
      return audio.toggle();
    },

    onResetCamera() {
      activeScene.resetCamera();
    },

    onScreenshot() {
      activeScene.render(performance.now() * 0.001);
      const link = document.createElement('a');
      link.download = `cosmic-observatory-${activeSceneId}-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    },
  });

  // Allow deep-linking via URL hash (e.g. #solarsystem or #blackhole)
  const initialHash = window.location.hash.replace('#', '');
  if (initialHash && scenes[initialHash]) {
    activeSceneId = initialHash;
    activeScene = scenes[initialHash];
  }

  activeScene.mount();
  ui.bindScene(activeSceneId, activeScene);

  window.addEventListener('resize', () => {
    activeScene.resize(window.innerWidth, window.innerHeight);
  });

  // Main Animation Loop
  let lastNow = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let displayedFps = 60;
  let lastTelemetryUpdate = 0;

  function frame(now) {
    requestAnimationFrame(frame);

    const wallDt = Math.min(0.25, Math.max(0.001, (now - lastNow) * 0.001));
    const rawDt = Math.min(0.05, wallDt);
    lastNow = now;

    activeScene.update(rawDt, wallDt, now);
    activeScene.render(now * 0.001);

    const ap = activeScene.getAudioParams();
    audio.update(ap, ap.camDist);

    fpsAccum += wallDt;
    fpsFrames++;
    if (now - lastTelemetryUpdate > 160) {
      if (fpsAccum > 0) displayedFps = fpsFrames / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
      lastTelemetryUpdate = now;
      ui.renderTelemetry(activeScene.getTelemetry(displayedFps));
    }
  }

  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', boot);
