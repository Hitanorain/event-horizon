// Cosmic Observatory - Multi-Scene Orchestrator (Event Horizon Black Hole + Solar System + Future Atlas)

import { HDRPostProcessor } from './postprocess.js';
import { BlackHoleScene } from './scenes/blackhole/BlackHoleScene.js';
import { SolarSystemScene } from './scenes/solarsystem/SolarSystemScene.js';
import { ConstellationsScene } from './scenes/constellations/ConstellationsScene.js';
import { GalaxyScene } from './scenes/galaxy/GalaxyScene.js';
import { UniverseScene } from './scenes/universe/UniverseScene.js';
import { PulsarScene } from './scenes/pulsar/PulsarScene.js';
import { NebulaScene } from './scenes/nebula/NebulaScene.js';
import { TDEScene } from './scenes/tde/TDEScene.js';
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

  let lastScaleWarpMs = 0;
  let ui = null;
  let activeSceneId = 'blackhole';
  let activeScene = null;

  function switchScene(sceneId) {
    if (!scenes[sceneId] || sceneId === activeSceneId) return;
    activeScene.unmount();
    activeSceneId = sceneId;
    activeScene = scenes[sceneId];
    activeScene.mount();
    ui.bindScene(sceneId, activeScene);
  }

  // Seamless scroll-zoom cosmic scale transitions:
  // Solar System <-> Milky Way <-> Observable Universe (plus Milky Way Core Sgr A* -> Black Hole!)
  function handleScaleWarp(fromScene, dir, focusedId) {
    const now = performance.now();
    if (now - lastScaleWarpMs < 1300) return; // Cooldown prevents trackpad double-jumps
    lastScaleWarpMs = now;

    if (fromScene === 'solarsystem' && dir === 'out') {
      switchScene('galaxy');
      scenes.galaxy.focusLandmark('solar');
      scenes.galaxy.camera.distance = 18;
      scenes.galaxy.camera.targetDistance = 26;
      ui.showScaleToast('✦ 跨尺度缩放跃迁 · 太阳系 → 银河系（猎户支臂）');
    } else if (fromScene === 'constellations' && dir === 'out') {
      switchScene('galaxy');
      scenes.galaxy.focusLandmark('solar');
      scenes.galaxy.camera.distance = 20;
      scenes.galaxy.camera.targetDistance = 42;
      ui.showScaleToast('✦ 跨尺度缩放跃迁 · 天球星座 → 银河系');
    } else if (fromScene === 'galaxy' && dir === 'out') {
      switchScene('universe');
      scenes.universe.focusStop('localgroup');
      scenes.universe.camera.distance = 16;
      scenes.universe.camera.targetDistance = 30;
      ui.showScaleToast('✦ 跨尺度缩放跃迁 · 银河系 → 可观测宇宙（本星系群）');
    } else if (fromScene === 'galaxy' && dir === 'in') {
      if (focusedId === 'core') {
        switchScene('blackhole');
        ui.showScaleToast('✦ 深入银心人马座 A* → 黑洞事件视界');
      } else {
        switchScene('solarsystem');
        scenes.solarsystem.focusBody('sun', false);
        scenes.solarsystem.camera.distance = 360;
        scenes.solarsystem.camera.targetDistance = 210;
        ui.showScaleToast('✦ 跨尺度缩放跃迁 · 银河系 → 太阳系');
      }
    } else if (fromScene === 'universe' && dir === 'in') {
      switchScene('galaxy');
      scenes.galaxy.focusLandmark('overview');
      scenes.galaxy.camera.distance = 175;
      scenes.galaxy.camera.targetDistance = 112;
      ui.showScaleToast('✦ 跨尺度缩放跃迁 · 可观测宇宙 → 银河系');
    }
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
      }, handleScaleWarp),
      constellations: new ConstellationsScene(gl, canvas, post, (c) => {
        if (ui && activeSceneId === 'constellations') {
          ui.updateConstellationUI(c, scenes.constellations.state.starDepth);
        }
      }, handleScaleWarp),
      galaxy: new GalaxyScene(gl, canvas, post, (lm) => {
        if (ui && activeSceneId === 'galaxy') {
          ui.updateGalaxyLandmarkUI(lm);
        }
      }, handleScaleWarp),
      universe: new UniverseScene(gl, canvas, post, (st) => {
        if (ui && activeSceneId === 'universe') {
          ui.updateUniverseStopUI(st);
        }
      }, handleScaleWarp),
      pulsar: new PulsarScene(gl, canvas, post, (p) => {
        if (ui && activeSceneId === 'pulsar') {
          ui.updatePulsarUI(p);
          ui.syncFromState();
        }
      }),
      nebula: new NebulaScene(gl, canvas, post, (p) => {
        if (ui && activeSceneId === 'nebula') {
          ui.updateNebulaUI(p);
          ui.syncFromState();
        }
      }),
      tde: new TDEScene(gl, canvas, post, (p) => {
        if (ui && activeSceneId === 'tde') {
          ui.updateTDEUI(p);
          ui.syncFromState();
        }
      }, () => {
        if (ui && activeSceneId === 'tde') {
          ui.syncSingleControl('phase');
          ui.syncSingleControl('autoPlay');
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
  activeSceneId = 'blackhole';
  activeScene = scenes[activeSceneId];

  ui = new UIController({
    onSwitchScene(sceneId) {
      switchScene(sceneId);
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

    onSelectConstellation(constId) {
      if (activeSceneId !== 'constellations') return;
      scenes.constellations.selectConstellation(constId);
    },

    onFocusGalaxyLandmark(landmarkId) {
      if (activeSceneId !== 'galaxy') return;
      scenes.galaxy.focusLandmark(landmarkId);
    },

    onFocusUniverseStop(stopId) {
      if (activeSceneId !== 'universe') return;
      scenes.universe.focusStop(stopId);
    },

    onSelectPulsarPreset(presetId) {
      if (activeSceneId !== 'pulsar') return;
      scenes.pulsar.selectPreset(presetId);
    },

    onSelectNebulaPreset(presetId) {
      if (activeSceneId !== 'nebula') return;
      scenes.nebula.selectPreset(presetId);
    },

    onSelectTDEPreset(presetId) {
      if (activeSceneId !== 'tde') return;
      scenes.tde.selectPreset(presetId);
    },

    onParamChange(key) {
      if (activeSceneId === 'blackhole') {
        scenes.blackhole.cancelTween();
      } else if (activeSceneId === 'constellations' && key === 'starDepth') {
        ui.updateConstellationUI(
          scenes.constellations.getSelectedConstellation(),
          scenes.constellations.state.starDepth
        );
      } else if (activeSceneId === 'nebula' && key === 'palette') {
        ui.updateNebulaUI(scenes.nebula.getActivePreset());
      } else if (activeSceneId === 'tde' && key === 'phase') {
        scenes.tde.state.autoPlay = false;
        ui.syncSingleControl('autoPlay');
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
        else if (activeSceneId === 'constellations') switchScene('galaxy');
        else if (activeSceneId === 'galaxy') scenes.galaxy.focusLandmark('overview');
        else if (activeSceneId === 'universe') scenes.universe.focusStop('cosmicweb');
        else if (activeSceneId === 'pulsar' || activeSceneId === 'nebula' || activeSceneId === 'tde') {
          activeScene.resetCamera();
        }
      } else if (action === 'surfaceSkim') {
        if (activeSceneId === 'solarsystem') scenes.solarsystem.enterSurfaceInspection();
        else if (activeSceneId === 'constellations') {
          const cs = scenes.constellations;
          cs.state.starDepth = cs.state.starDepth > 0.1 ? 0.0 : 1.0;
          ui.syncFromState();
          ui.updateConstellationUI(cs.getSelectedConstellation(), cs.state.starDepth);
        } else if (activeSceneId === 'galaxy') scenes.galaxy.focusLandmark('solar');
        else if (activeSceneId === 'universe') scenes.universe.focusStop('localgroup');
        else if (activeSceneId === 'pulsar') {
          const ps = scenes.pulsar;
          ps.targetPhi = Math.max(0.18, (ps.state.obliquity * Math.PI) / 180);
          ps.targetDistance = 36.0;
          ps.targetPanOffset.fill(0);
        } else if (activeSceneId === 'nebula') {
          const ns = scenes.nebula;
          ns.state.palette = (Math.round(ns.state.palette) + 1) % 3;
          ui.syncSingleControl('palette');
          ui.updateNebulaUI(ns.getActivePreset());
        } else if (activeSceneId === 'tde') {
          scenes.tde.replayDisruption();
        }
      } else if (action === 'alignPulsarBeam' && activeSceneId === 'pulsar') {
        const ps = scenes.pulsar;
        ps.targetPhi = Math.max(0.18, (ps.state.obliquity * Math.PI) / 180);
        ps.targetDistance = 36.0;
        ps.targetPanOffset.fill(0);
      } else if (action === 'replayTDE' && activeSceneId === 'tde') {
        scenes.tde.replayDisruption();
      } else if (action === 'toggle3dDepth' && activeSceneId === 'constellations') {
        const cs = scenes.constellations;
        cs.state.starDepth = cs.state.starDepth > 0.1 ? 0.0 : 1.0;
        ui.syncFromState();
        ui.updateConstellationUI(cs.getSelectedConstellation(), cs.state.starDepth);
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
