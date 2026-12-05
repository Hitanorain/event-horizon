// Unified Cosmic Observatory UI Controller:
// - Cosmic Atlas Scene Switcher & Future Wonders Roadmap Modal
// - Dynamic Per-Scene Parameter Console (Black Hole & Solar System)
// - Dynamic Telemetry Bar, Bottom Dock, Moon Sub-Dock & Planetary Surface Inspection Card

import { PRESETS } from './presets.js';
import { COSMIC_ATLAS } from './scenes/registry.js';

const BLACKHOLE_TABS = [
  { id: 'physics', label: '黑洞物理' },
  { id: 'disk',    label: '吸积盘' },
  { id: 'cosmos',  label: '周围天体' },
  { id: 'optics',  label: '电影光学' },
];

const BLACKHOLE_CONTROLS = {
  physics: [
    { type: 'slider', key: 'mass',    label: '黑洞质量 (Mass)',         min: 0.45, max: 2.2,  step: 0.01, fmt: (v) => `${v.toFixed(2)} M₀` },
    { type: 'slider', key: 'spin',    label: 'Kerr 自旋 (Spin a*)',     min: 0.0,  max: 0.998,step: 0.002,fmt: (v) => `${v.toFixed(3)} c` },
    { type: 'slider', key: 'lensing', label: '引力透镜强度 (Lensing)',   min: 0.0,  max: 1.8,  step: 0.01, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'doppler', label: '多普勒聚束 (Doppler)',     min: 0.0,  max: 1.5,  step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  disk: [
    { type: 'slider', key: 'diskDensity',     label: '吸积盘密度与亮度',         min: 0.0,  max: 2.0,   step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'diskTemp',        label: '等离子体温度 (Temp)',      min: 2200, max: 22000, step: 100,  fmt: (v) => `${Math.round(v).toLocaleString()} K` },
    { type: 'slider', key: 'diskOuterRadius', label: '吸积盘外径 (Outer R)',     min: 5.5,  max: 16.0,  step: 0.1,  fmt: (v) => `${v.toFixed(1)} Rs` },
    { type: 'slider', key: 'diskThickness',   label: '吸积盘厚度 (Thickness)',   min: 0.12, max: 0.85,  step: 0.01, fmt: (v) => `${v.toFixed(2)}` },
    { type: 'slider', key: 'diskTurbulence',  label: '湍流丝状对比度',           min: 0.2,  max: 1.6,   step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'diskSpeed',       label: '吸积盘旋转速度',           min: 0.0,  max: 2.5,   step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'jetIntensity',    label: '相对论两极喷流 (Jets)',    min: 0.0,  max: 1.6,   step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  cosmos: [
    { type: 'toggle', key: 'showPlanet',      label: '环绕系外行星 (Exoplanet)' },
    { type: 'toggle', key: 'showCompanion',   label: '蓝巨星伴星 (Companion Star)' },
    { type: 'toggle', key: 'showGalaxy',      label: '背景漩涡星系 (Spiral Galaxy)' },
    { type: 'button', action: 'alignEinstein',label: '✦ 对齐背景星系 · 观测 Einstein Ring' },
    { type: 'slider', key: 'orbitSpeed',      label: '周围天体公转速度',         min: 0.0,  max: 3.0,   step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'starDensity',     label: '深空星场密度',             min: 0.0,  max: 2.0,   step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'nebulaIntensity', label: '银河与星云亮度',           min: 0.0,  max: 2.0,   step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  optics: [
    { type: 'toggle', key: 'autoOrbit',           label: '电影相机自动环绕 (Auto-Orbit)' },
    { type: 'slider', key: 'exposure',            label: '电影曝光 (Exposure)',        min: 0.5,  max: 2.2, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',      label: 'HDR 辉光 (Bloom)',           min: 0.0,  max: 1.8, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare',     label: '变形宽银幕炫光 (Anamorphic)', min: 0.0,  max: 1.6, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'chromaticAberration', label: '镜头色散 (Chromatic)',       min: 0.0,  max: 1.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'filmGrain',           label: '胶片颗粒 (Film Grain)',      min: 0.0,  max: 0.5, step: 0.01, fmt: (v) => `${Math.round(v * 200)}%` },
    { type: 'slider', key: 'timeScale',           label: '时间流速 (Time Scale)',      min: 0.1,  max: 3.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'autoOrbitSpeed',      label: '自动环绕速度',               min: -0.5, max: 0.5, step: 0.02, fmt: (v) => `${v.toFixed(2)}` },
    { type: 'quality' },
  ],
};

const SOLAR_TABS = [
  { id: 'system',  label: '星系与轨道' },
  { id: 'surface', label: '表面与光学' },
];

const GALAXY_TABS = [
  { id: 'structure', label: '星系结构' },
  { id: 'dynamics',  label: '动力学与光学' },
];

const GALAXY_CONTROLS = {
  structure: [
    { type: 'toggle', key: 'showHalo',        label: '银晕球状星团与麦哲伦云' },
    { type: 'toggle', key: 'showLandmarks',   label: '显示银河地标与太阳系定位' },
    { type: 'button', action: 'galaxySolar',  label: '✦ 定位太阳系 · 猎户本地支臂' },
    { type: 'slider', key: 'armTwist',        label: '旋臂缠绕紧度 (Arm Twist)',   min: 0.45, max: 1.80, step: 0.02, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'barStrength',     label: '中央恒星棒强度 (Bar)',       min: 0.0,  max: 1.40, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'dustOpacity',     label: '暗尘埃吸收带厚度 (Dust)',    min: 0.0,  max: 1.50, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'nebulaBrightness',label: 'H-II 与旋臂星云亮度',        min: 0.0,  max: 1.80, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  dynamics: [
    { type: 'toggle', key: 'autoOrbit',       label: '相机自动环绕 (Auto-Orbit)' },
    { type: 'slider', key: 'timeScale',       label: '银河自转流速 (Time Scale)',  min: 0.0,  max: 4.0,  step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'starDensity',     label: '恒星粒子密度 (Stars)',       min: 0.20, max: 1.0,  step: 0.02, fmt: (v) => `${Math.round(v * 155)}k` },
    { type: 'slider', key: 'starSize',        label: '恒星发光尺度 (Star Size)',   min: 0.50, max: 1.80, step: 0.02, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.55, max: 1.80, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: 'HDR 辉光 (Bloom)',           min: 0.0,  max: 1.50, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0,  max: 1.40, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

const UNIVERSE_TABS = [
  { id: 'web',    label: '大尺度结构' },
  { id: 'optics', label: '视界与光学' },
];

const UNIVERSE_CONTROLS = {
  web: [
    { type: 'toggle', key: 'showLabels',      label: '显示星系团与大尺度地标' },
    { type: 'toggle', key: 'showVoids',       label: '显示宇宙巨洞标注 (Boötes)' },
    { type: 'button', action: 'uniLaniakea',  label: '✦ 聚焦拉尼亚凯亚引力流域' },
    { type: 'slider', key: 'laniakeaFlow',    label: '拉尼亚凯亚引力流线强度',     min: 0.0,  max: 1.80, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'filamentWeb',     label: '暗物质纤维网亮度 (Web)',     min: 0.0,  max: 1.80, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'cmbHorizon',      label: 'CMB 宇宙微波背景球壳',       min: 0.0,  max: 1.40, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'galaxyDensity',   label: '星系节点粒子密度',           min: 0.25, max: 1.0,  step: 0.02, fmt: (v) => `${Math.round(v * 140)}k` },
  ],
  optics: [
    { type: 'toggle', key: 'autoOrbit',       label: '相机自动环绕 (Auto-Orbit)' },
    { type: 'slider', key: 'timeScale',       label: '引力流演进速度 (Flow)',      min: 0.0,  max: 3.0,  step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.55, max: 1.80, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: 'HDR 辉光 (Bloom)',           min: 0.0,  max: 1.50, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0,  max: 1.40, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

const CONSTELLATION_TABS = [
  { id: 'sky',    label: '天球与星座' },
  { id: 'optics', label: '光学设置' },
];

const CONSTELLATION_CONTROLS = {
  sky: [
    { type: 'toggle', key: 'showGrid',        label: '天球赤道经纬网与黄道线 (RA/Dec)' },
    { type: 'toggle', key: 'showStarNames',   label: '显示亮星英文名与光年距离' },
    { type: 'toggle', key: 'showLabels',      label: '显示天球星座名称标签' },
    { type: 'button', action: 'toggle3dDepth',label: '✦ 一键展开 / 还原 3D 光年景深' },
    { type: 'slider', key: 'starDepth',       label: '恒星真实 3D 光年景深',       min: 0.0,  max: 1.0,  step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'lineBrightness',  label: '星座连线亮度 (Lines)',       min: 0.0,  max: 1.60, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'milkyWayGlow',    label: '天球银河背景亮度',           min: 0.0,  max: 1.80, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  optics: [
    { type: 'toggle', key: 'autoOrbit',       label: '星空缓慢巡航 (Auto-Pan)' },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.60, max: 1.80, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: '星光 HDR 辉光 (Bloom)',      min: 0.0,  max: 1.40, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0,  max: 1.20, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

const SOLAR_CONTROLS = {
  system: [
    { type: 'toggle', key: 'showOrbits',      label: '显示行星与卫星轨道线' },
    { type: 'toggle', key: 'showLabels',      label: '显示天体交互标签' },
    { type: 'toggle', key: 'autoOrbit',       label: '相机缓慢环绕 (Auto-Orbit)' },
    { type: 'button', action: 'solarOverview',label: '☀ 返回太阳系全景视角' },
    { type: 'slider', key: 'timeScale',       label: '轨道时间流速 (Time Scale)', min: 0.0, max: 4.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'planetScale',     label: '天体视觉比例 (Size Scale)', min: 0.5, max: 2.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'asteroidDensity', label: '小行星带与柯伊伯带密度',     min: 0.0, max: 1.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'autoOrbitSpeed',  label: '自动环绕速度',              min: -0.4,max: 0.4, step: 0.02, fmt: (v) => `${v.toFixed(2)}` },
  ],
  surface: [
    { type: 'slider', key: 'solarActivity',   label: '太阳耀斑与日珥火舌强度',     min: 0.0, max: 2.0, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'sunCorona',       label: '太阳日冕光晕 (Sun Corona)',  min: 0.0, max: 1.5, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'surfaceDetail',   label: '近轨表面微观地貌 LOD',       min: 0.0, max: 1.5, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'atmosphereGlow',  label: '大气瑞利散射辉光',           min: 0.0, max: 1.8, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'cloudSpeed',      label: '云层与气旋流动速度',         min: 0.0, max: 3.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.6, max: 1.8, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: 'HDR 辉光 (Bloom)',           min: 0.0, max: 1.6, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0, max: 1.4, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

const PULSAR_TABS = [
  { id: 'magneto', label: '脉冲星磁层' },
  { id: 'optics',  label: '光学设置' },
];

const PULSAR_CONTROLS = {
  magneto: [
    { type: 'button', action: 'alignPulsarBeam', label: '✦ 对齐灯塔扫射视角 (观测脉冲峰值)' },
    { type: 'slider', key: 'spinSpeed',       label: '视觉自转速率 (Spin)',        min: 0.05, max: 3.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'obliquity',       label: '磁轴倾角 α (Obliquity)',     min: 0,    max: 80,  step: 1,    fmt: (v) => `${Math.round(v)}°` },
    { type: 'slider', key: 'beamIntensity',   label: '同步辐射灯塔光束 (Beams)',    min: 0.0,  max: 2.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'fieldDensity',    label: '3D 磁偶极子力线亮度',         min: 0.0,  max: 2.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'nebulaIntensity', label: '脉冲星风星云环 (PWN)',       min: 0.0,  max: 2.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  optics: [
    { type: 'toggle', key: 'autoOrbit',       label: '相机自动环绕 (Auto-Orbit)' },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.55, max: 1.8, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: 'HDR 辉光 (Bloom)',           min: 0.0,  max: 1.6, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0,  max: 1.5, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

const NEBULA_TABS = [
  { id: 'volume', label: '星云与波段' },
  { id: 'optics', label: '光学设置' },
];

const NEBULA_CONTROLS = {
  volume: [
    {
      type: 'segmented',
      key: 'palette',
      label: '多波段光谱渲染 (Spectral Band)',
      options: [
        { value: 0, label: 'Hubble SHO' },
        { value: 1, label: 'Hα / O-III' },
        { value: 2, label: 'JWST 红外' },
      ],
    },
    { type: 'slider', key: 'density',         label: '星际气体光学密度 (Density)', min: 0.35, max: 2.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'turbulence',      label: '冲击波丝状湍流 (Turbulence)',min: 0.45, max: 1.8, step: 0.02, fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'ionization',      label: '紫外电离发光强度',           min: 0.35, max: 2.0, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'expansionSpeed',  label: '星云膨胀流动速率',           min: 0.0,  max: 3.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
  ],
  optics: [
    { type: 'toggle', key: 'autoOrbit',       label: '相机自动环绕 (Auto-Orbit)' },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.55, max: 1.8, step: 0.02, fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: 'HDR 辉光 (Bloom)',           min: 0.0,  max: 1.5, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0,  max: 1.3, step: 0.02, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

const TDE_TABS = [
  { id: 'tde',    label: '潮汐撕裂演化' },
  { id: 'optics', label: '光学设置' },
];

const TDE_CONTROLS = {
  tde: [
    { type: 'toggle', key: 'autoPlay',        label: '自动循环演进撕裂过程' },
    { type: 'toggle', key: 'showRocheRing',   label: '显示洛希极限边界 (Roche Limit)' },
    { type: 'button', action: 'replayTDE',    label: '✦ 从头重播撕裂全过程' },
    { type: 'slider', key: 'phase',           label: '演化时间轴 (手动拖动定格)',   min: 0.0,  max: 1.0,   step: 0.005, fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'timeScale',       label: '演进播放速率 (Time Scale)',   min: 0.1,  max: 2.5,   step: 0.05,  fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'tidalStretch',    label: '潮汐拉伸剪切强度',            min: 0.55, max: 1.8,   step: 0.02,  fmt: (v) => `${v.toFixed(2)}×` },
    { type: 'slider', key: 'starTemp',        label: '恒星等离子体温度 (Temp)',     min: 2800, max: 20000, step: 100,   fmt: (v) => `${Math.round(v).toLocaleString()} K` },
    { type: 'slider', key: 'shockGlow',       label: '近心点激波闪耀 (Shock)',      min: 0.0,  max: 2.0,   step: 0.02,  fmt: (v) => `${Math.round(v * 100)}%` },
  ],
  optics: [
    { type: 'toggle', key: 'autoOrbit',       label: '相机自动环绕 (Auto-Orbit)' },
    { type: 'slider', key: 'exposure',        label: '电影曝光 (Exposure)',        min: 0.55, max: 1.8,   step: 0.02,  fmt: (v) => `${v.toFixed(2)} EV` },
    { type: 'slider', key: 'bloomIntensity',  label: 'HDR 辉光 (Bloom)',           min: 0.0,  max: 1.5,   step: 0.02,  fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'slider', key: 'anamorphicFlare', label: '宽银幕炫光 (Anamorphic)',    min: 0.0,  max: 1.4,   step: 0.02,  fmt: (v) => `${Math.round(v * 100)}%` },
    { type: 'quality' },
  ],
};

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.activeSceneId = 'blackhole';
    this.activeState = null;
    this.controls = new Map();
    this.activeTab = 'physics';
    this.panelOpen = true;
    this.cinemaMode = false;

    this._buildSceneSwitcher();
    this._buildAtlasModal();
    this._bindGlobalActions();
    this._bindKeyboard();
  }

  _buildSceneSwitcher() {
    const bar = document.getElementById('scene-switcher');
    if (!bar) return;
    bar.innerHTML = '';

    for (const item of COSMIC_ATLAS) {
      if (item.status !== 'active') continue;
      const btn = document.createElement('button');
      btn.className = 'scene-pill';
      btn.dataset.scene = item.id;
      btn.title = `${item.name} · ${item.enName}`;
      btn.innerHTML = `<span class="scene-pill-icon">${item.icon}</span><span>${item.shortName || item.name}</span>`;
      btn.addEventListener('click', () => this.cb.onSwitchScene(item.id));
      bar.appendChild(btn);
    }

    const atlasBtn = document.createElement('button');
    atlasBtn.className = 'scene-pill atlas-open-btn';
    atlasBtn.id = 'btn-open-atlas';
    atlasBtn.innerHTML = '<span>✦ 图谱</span>';
    atlasBtn.title = '查看全部天体物理模拟场景图谱';
    atlasBtn.addEventListener('click', () => this.toggleAtlasModal(true));
    bar.appendChild(atlasBtn);
  }

  _buildAtlasModal() {
    const grid = document.getElementById('atlas-grid');
    if (!grid) return;
    grid.innerHTML = '';

    for (const item of COSMIC_ATLAS) {
      const card = document.createElement('div');
      card.className = `atlas-card ${item.status === 'active' ? 'is-active-ready' : 'is-planned'}`;
      card.dataset.scene = item.id;
      card.style.setProperty('--card-accent', item.accent);
      card.innerHTML = `
        <div class="atlas-card-top">
          <span class="atlas-icon">${item.icon}</span>
          <span class="atlas-status-badge">${item.status === 'active' ? '已上线 · 可交互' : '规划中 · Roadmap'}</span>
        </div>
        <div class="atlas-card-category">${item.category}</div>
        <h3 class="atlas-card-title">${item.name} <span>${item.enName}</span></h3>
        <p class="atlas-card-desc">${item.summary}</p>
        <div class="atlas-card-footer">
          ${item.status === 'active' ? '<span class="atlas-enter-cta">进入实时模拟 →</span>' : '<span class="atlas-soon-cta">后续版本逐步扩展</span>'}
        </div>
      `;
      if (item.status === 'active') {
        card.addEventListener('click', () => {
          this.toggleAtlasModal(false);
          this.cb.onSwitchScene(item.id);
        });
      }
      grid.appendChild(card);
    }

    const modal = document.getElementById('atlas-modal');
    document.getElementById('btn-close-atlas').addEventListener('click', () => this.toggleAtlasModal(false));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.toggleAtlasModal(false);
    });
  }

  toggleAtlasModal(open) {
    const modal = document.getElementById('atlas-modal');
    if (!modal) return;
    modal.classList.toggle('open', open);
    if (open) {
      document.querySelectorAll('.atlas-card').forEach((c) => {
        c.classList.toggle('is-current', c.dataset.scene === this.activeSceneId);
      });
    }
  }

  bindScene(sceneId, scene) {
    this.activeSceneId = sceneId;
    this.activeState = scene.state;

    // Update top header brand & active switcher pills
    const meta = COSMIC_ATLAS.find((c) => c.id === sceneId) || COSMIC_ATLAS[0];
    document.getElementById('brand-title').textContent = meta.enName;
    document.getElementById('brand-badge').textContent = meta.badge;
    document.documentElement.style.setProperty('--accent', meta.accent);

    document.querySelectorAll('.scene-pill[data-scene]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scene === sceneId);
    });

    // Rebuild parameter drawer tabs & controls for the active scene
    const tabs = sceneId === 'blackhole' ? BLACKHOLE_TABS
      : sceneId === 'solarsystem' ? SOLAR_TABS
      : sceneId === 'constellations' ? CONSTELLATION_TABS
      : sceneId === 'galaxy' ? GALAXY_TABS
      : sceneId === 'universe' ? UNIVERSE_TABS
      : sceneId === 'pulsar' ? PULSAR_TABS
      : sceneId === 'nebula' ? NEBULA_TABS
      : TDE_TABS;
    const specMap = sceneId === 'blackhole' ? BLACKHOLE_CONTROLS
      : sceneId === 'solarsystem' ? SOLAR_CONTROLS
      : sceneId === 'constellations' ? CONSTELLATION_CONTROLS
      : sceneId === 'galaxy' ? GALAXY_CONTROLS
      : sceneId === 'universe' ? UNIVERSE_CONTROLS
      : sceneId === 'pulsar' ? PULSAR_CONTROLS
      : sceneId === 'nebula' ? NEBULA_CONTROLS
      : TDE_CONTROLS;
    this.activeTab = tabs[0].id;
    this._rebuildDrawer(tabs, specMap);

    // Rebuild bottom dock for the active scene
    const moonDock = document.getElementById('moon-dock');
    const surfaceCard = document.getElementById('surface-card');

    if (sceneId === 'blackhole') {
      moonDock.style.display = 'none';
      surfaceCard.style.display = 'none';
      this._buildBlackHoleDock(scene.activePresetId);
      const p = PRESETS[scene.activePresetId];
      document.getElementById('preset-subtitle').textContent = p ? p.subtitle : meta.summary;
      document.getElementById('controls-hint').innerHTML =
        '<span>左键旋转</span> · <span>中键平移</span> · <span>滚轮缩放</span> · <span>H 纯净影院</span>';
    } else if (sceneId === 'solarsystem') {
      this._buildSolarDock(scene.getPrimaryBodies(), scene.focusedId);
      this.updateSolarFocusUI(scene.getFocusedBodyInfo());
      document.getElementById('controls-hint').innerHTML =
        '<span>左键旋转</span> · <span>中键平移</span> · <span>滚轮放大看表面 / 拉远跃迁银河系</span>';
    } else if (sceneId === 'constellations') {
      moonDock.style.display = 'none';
      this._buildConstellationsDock(scene.getConstellations(), scene.selectedId);
      this.updateConstellationUI(scene.getSelectedConstellation(), scene.state.starDepth);
      document.getElementById('controls-hint').innerHTML =
        '<span>左键观星</span> · <span>中键平移</span> · <span>滚轮调视场 / 拉远跃迁银河系</span>';
    } else if (sceneId === 'galaxy') {
      moonDock.style.display = 'none';
      this._buildGalaxyDock(scene.getLandmarks(), scene.focusedId);
      this.updateGalaxyLandmarkUI(scene.getFocusedLandmark());
      document.getElementById('controls-hint').innerHTML =
        '<span>左键环绕</span> · <span>中键平移</span> · <span>滚轮缩放可无缝切换太阳系 / 宇宙网</span>';
    } else if (sceneId === 'universe') {
      moonDock.style.display = 'none';
      this._buildUniverseDock(scene.getStops(), scene.focusedId);
      this.updateUniverseStopUI(scene.getFocusedStop());
      document.getElementById('controls-hint').innerHTML =
        '<span>左键环绕</span> · <span>中键平移</span> · <span>滚轮拉近可无缝进入银河系</span>';
    } else if (sceneId === 'pulsar') {
      moonDock.style.display = 'none';
      this._buildPulsarDock(scene.getPresets(), scene.activePresetId);
      this.updatePulsarUI(scene.getActivePreset());
      document.getElementById('controls-hint').innerHTML =
        '<span>左键环绕</span> · <span>中键平移</span> · <span>滚轮缩放</span> · <span>Space 暂停</span>';
    } else if (sceneId === 'nebula') {
      moonDock.style.display = 'none';
      this._buildNebulaDock(scene.getPresets(), scene.activePresetId);
      this.updateNebulaUI(scene.getActivePreset());
      document.getElementById('controls-hint').innerHTML =
        '<span>左键穿行 3D 星云</span> · <span>中键平移</span> · <span>滚轮缩放</span> · <span>右侧切换多波段光谱</span>';
    } else {
      moonDock.style.display = 'none';
      this._buildTDEDock(scene.getPresets(), scene.activePresetId);
      this.updateTDEUI(scene.getActivePreset());
      document.getElementById('controls-hint').innerHTML =
        '<span>左键环绕</span> · <span>中键平移</span> · <span>滚轮缩放</span> · <span>右侧时间轴可拖动定格任意瞬间</span>';
    }

    this.syncFromState();
  }

  _rebuildDrawer(tabs, specMap) {
    this.controls.clear();
    const tabsNav = document.getElementById('panel-tabs');
    const contentWrap = document.getElementById('tab-content');
    tabsNav.innerHTML = '';
    contentWrap.innerHTML = '';
    tabsNav.style.gridTemplateColumns = `repeat(${tabs.length}, 1fr)`;

    tabs.forEach((tab, idx) => {
      const tabBtn = document.createElement('button');
      tabBtn.className = `panel-tab ${idx === 0 ? 'active' : ''}`;
      tabBtn.dataset.tab = tab.id;
      tabBtn.textContent = tab.label;
      tabBtn.addEventListener('click', () => {
        this.activeTab = tab.id;
        tabsNav.querySelectorAll('.panel-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab.id));
        contentWrap.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab.id}`));
      });
      tabsNav.appendChild(tabBtn);

      const pane = document.createElement('div');
      pane.id = `tab-${tab.id}`;
      pane.className = `tab-pane ${idx === 0 ? 'active' : ''}`;

      const items = specMap[tab.id] || [];
      for (const spec of items) {
        if (spec.type === 'toggle') {
          const row = document.createElement('label');
          row.className = 'toggle-row';
          row.innerHTML = `
            <span class="control-label">${spec.label}</span>
            <span class="switch">
              <input type="checkbox" />
              <span class="switch-track"></span>
            </span>
          `;
          const input = row.querySelector('input');
          input.addEventListener('change', () => {
            this.activeState[spec.key] = input.checked;
            this.cb.onParamChange(spec.key, input.checked);
          });
          pane.appendChild(row);
          this.controls.set(spec.key, { type: 'toggle', input });
        } else if (spec.type === 'button') {
          const btn = document.createElement('button');
          btn.className = 'action-wide-btn';
          btn.textContent = spec.label;
          btn.addEventListener('click', () => this.cb.onSpecialAction(spec.action));
          pane.appendChild(btn);
        } else if (spec.type === 'slider') {
          const group = document.createElement('div');
          group.className = 'slider-group';
          group.innerHTML = `
            <div class="slider-header">
              <span class="control-label">${spec.label}</span>
              <span class="slider-value"></span>
            </div>
            <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" />
          `;
          const input = group.querySelector('input');
          const valEl = group.querySelector('.slider-value');
          input.addEventListener('input', () => {
            const val = parseFloat(input.value);
            this.activeState[spec.key] = val;
            valEl.textContent = spec.fmt(val);
            this._updateRangeFill(input);
            this.cb.onParamChange(spec.key, val);
          });
          pane.appendChild(group);
          this.controls.set(spec.key, { type: 'slider', input, valEl, fmt: spec.fmt });
        } else if (spec.type === 'segmented') {
          const sGroup = document.createElement('div');
          sGroup.className = 'quality-group';
          const btnsHtml = spec.options
            .map((opt) => `<button data-seg-val="${opt.value}">${opt.label}</button>`)
            .join('');
          sGroup.innerHTML = `
            <span class="control-label">${spec.label}</span>
            <div class="segmented-control">${btnsHtml}</div>
          `;
          const buttons = Array.from(sGroup.querySelectorAll('button'));
          buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
              const raw = btn.dataset.segVal;
              const parsed = Number.isNaN(Number(raw)) ? raw : Number(raw);
              this.activeState[spec.key] = parsed;
              buttons.forEach((b) => b.classList.toggle('active', b === btn));
              this.cb.onParamChange(spec.key, parsed);
            });
          });
          pane.appendChild(sGroup);
          this.controls.set(spec.key, { type: 'segmented', buttons });
        } else if (spec.type === 'quality') {
          const qGroup = document.createElement('div');
          qGroup.className = 'quality-group';
          qGroup.innerHTML = `
            <span class="control-label">渲染画质 (Render Quality)</span>
            <div class="segmented-control" id="quality-segmented">
              <button data-quality="performance">流畅</button>
              <button data-quality="high">电影</button>
              <button data-quality="ultra">极致 Ultra</button>
            </div>
          `;
          qGroup.querySelectorAll('button').forEach((btn) => {
            btn.addEventListener('click', () => {
              this.activeState.quality = btn.dataset.quality;
              this._syncQualityButtons();
              this.cb.onQualityChange(btn.dataset.quality);
            });
          });
          pane.appendChild(qGroup);
        }
      }

      contentWrap.appendChild(pane);
    });
  }

  _buildBlackHoleDock(activePresetId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    Object.values(PRESETS).forEach((preset) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${preset.id === activePresetId ? 'active' : ''}`;
      btn.dataset.preset = preset.id;
      btn.textContent = preset.name;
      btn.title = preset.subtitle;
      btn.addEventListener('click', () => {
        this.setActiveBlackHolePreset(preset.id);
        this.cb.onSelectBlackHolePreset(preset.id);
      });
      bar.appendChild(btn);
    });
  }

  setActiveBlackHolePreset(presetId) {
    const preset = PRESETS[presetId];
    if (preset) {
      document.getElementById('preset-subtitle').textContent = preset.subtitle;
    }
    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === presetId);
    });
  }

  _buildSolarDock(primaryBodies, focusedId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    primaryBodies.forEach((body) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${body.id === focusedId ? 'active' : ''}`;
      btn.dataset.body = body.id;
      btn.textContent = body.name;
      btn.title = `${body.name} (${body.enName}) · 点击聚焦，再次点击进入表面近轨`;
      btn.addEventListener('click', () => {
        this.cb.onFocusSolarBody(body.id);
      });
      bar.appendChild(btn);
    });
  }

  _buildGalaxyDock(landmarks, focusedId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    landmarks.forEach((lm) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${lm.id === focusedId ? 'active' : ''}`;
      btn.dataset.landmark = lm.id;
      btn.textContent = lm.name;
      btn.title = `${lm.name} (${lm.enName})`;
      btn.addEventListener('click', () => {
        this.cb.onFocusGalaxyLandmark(lm.id);
      });
      bar.appendChild(btn);
    });
  }

  updateGalaxyLandmarkUI(lm) {
    if (this.activeSceneId !== 'galaxy' || !lm) return;

    document.getElementById('preset-subtitle').textContent =
      `${lm.name} · ${lm.enName} · ${lm.category}`;

    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.landmark === lm.id);
    });

    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    card.classList.toggle('is-surface-active', lm.id === 'solar' || lm.id === 'core');

    document.getElementById('sc-title').textContent = `${lm.name} · ${lm.enName}`;
    document.getElementById('sc-badge').textContent = lm.category;
    document.getElementById('sc-desc').textContent = lm.facts.desc;

    // Update stat labels cleanly for Galaxy context
    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '银心距离 / 尺度';
      stats[1].querySelector('span').textContent = '动力学 / 质量';
      stats[2].querySelector('span').textContent = '恒星族群分布';
      stats[3].querySelector('span').textContent = '演化特征';
    }
    document.getElementById('sc-temp').textContent = lm.facts.distCore;
    document.getElementById('sc-diam').textContent = lm.facts.mass;
    document.getElementById('sc-atmos').textContent = lm.facts.stars;
    document.getElementById('sc-period').textContent = lm.facts.age;

    const primaryBtn = document.getElementById('btn-surface-skim');
    primaryBtn.textContent = lm.id === 'solar' ? '✦ 已定位至太阳系视角' : '✦ 飞抵太阳系 · 望向银心';
    primaryBtn.classList.toggle('active', lm.id === 'solar');
    document.getElementById('btn-solar-overview').textContent = '银河全景';
  }

  _buildUniverseDock(stops, focusedId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    stops.forEach((st) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${st.id === focusedId ? 'active' : ''}`;
      btn.dataset.stop = st.id;
      btn.textContent = st.name;
      btn.title = `${st.name} · ${st.category}`;
      btn.addEventListener('click', () => {
        this.cb.onFocusUniverseStop(st.id);
      });
      bar.appendChild(btn);
    });
  }

  updateUniverseStopUI(st) {
    if (this.activeSceneId !== 'universe' || !st) return;

    document.getElementById('preset-subtitle').textContent =
      `${st.name} · ${st.enName} · ${st.category}`;

    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.stop === st.id);
    });

    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    card.classList.toggle('is-surface-active', st.id === 'laniakea' || st.id === 'localgroup');

    document.getElementById('sc-title').textContent = `${st.name} · ${st.enName}`;
    document.getElementById('sc-badge').textContent = st.scaleLabel;
    document.getElementById('sc-desc').textContent = st.facts.desc;

    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '物理尺度';
      stats[1].querySelector('span').textContent = '质量与星系规模';
      stats[2].querySelector('span').textContent = '结构与动力学';
      stats[3].querySelector('span').textContent = '天文特征';
    }
    document.getElementById('sc-temp').textContent = st.facts.scale;
    document.getElementById('sc-diam').textContent = st.facts.mass;
    document.getElementById('sc-atmos').textContent = st.facts.structure;
    document.getElementById('sc-period').textContent = st.facts.highlight;

    const primaryBtn = document.getElementById('btn-surface-skim');
    primaryBtn.textContent = st.id === 'localgroup' ? '✦ 已在本星系群 (M31)' : '✦ 深入本星系群 (M31)';
    primaryBtn.classList.toggle('active', st.id === 'localgroup');
    document.getElementById('btn-solar-overview').textContent = '宇宙网全景';
  }

  _buildConstellationsDock(constellations, selectedId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    constellations.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${c.id === selectedId ? 'active' : ''}`;
      btn.dataset.constellation = c.id;
      const shortZh = c.name.replace(/\s*\([^)]*\)/, '').replace(/座$/, '');
      btn.textContent = `${c.enName} ${shortZh}`;
      btn.title = `${c.enName} · ${c.name} · ${c.season}`;
      btn.addEventListener('click', () => {
        this.cb.onSelectConstellation(c.id);
      });
      bar.appendChild(btn);
    });
  }

  updateConstellationUI(c, starDepth = 0) {
    if (this.activeSceneId !== 'constellations' || !c) return;

    document.getElementById('preset-subtitle').textContent =
      `${c.enName} · ${c.name} (${c.latin}) · ${c.season}`;

    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.constellation === c.id);
    });

    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    const is3d = starDepth > 0.1;
    card.classList.toggle('is-surface-active', is3d);

    document.getElementById('sc-title').textContent = `${c.enName} · ${c.name}`;
    document.getElementById('sc-badge').textContent = c.season;
    document.getElementById('sc-desc').textContent = c.desc;

    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '最亮主星';
      stats[1].querySelector('span').textContent = '恒星真实距离';
      stats[2].querySelector('span').textContent = '代表深空天体';
      stats[3].querySelector('span').textContent = 'IAU 缩写 / 季节';
    }
    document.getElementById('sc-temp').textContent = c.brightest;
    document.getElementById('sc-diam').textContent = c.span;
    document.getElementById('sc-atmos').textContent = c.deepSky;
    document.getElementById('sc-period').textContent = `${c.latin} · ${c.season}`;

    const primaryBtn = document.getElementById('btn-surface-skim');
    primaryBtn.textContent = is3d ? '✦ 还原地球天球视角' : '✦ 展开 3D 真实光年景深';
    primaryBtn.classList.toggle('active', is3d);
    document.getElementById('btn-solar-overview').textContent = '切换至银河系';
  }

  _buildPulsarDock(presets, activeId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${p.id === activeId ? 'active' : ''}`;
      btn.dataset.pulsar = p.id;
      btn.textContent = p.name;
      btn.title = `${p.name} · ${p.zhName}`;
      btn.addEventListener('click', () => this.cb.onSelectPulsarPreset(p.id));
      bar.appendChild(btn);
    });
  }

  updatePulsarUI(p) {
    if (this.activeSceneId !== 'pulsar' || !p) return;
    document.getElementById('preset-subtitle').textContent = `${p.name} · ${p.zhName}`;
    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.pulsar === p.id);
    });

    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    card.classList.remove('is-surface-active');
    document.getElementById('sc-title').textContent = p.name;
    document.getElementById('sc-badge').textContent = p.badge;
    document.getElementById('sc-desc').textContent = p.facts.desc;

    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '自转周期';
      stats[1].querySelector('span').textContent = '表面磁场强度';
      stats[2].querySelector('span').textContent = '星体尺度';
      stats[3].querySelector('span').textContent = '距离与方位';
    }
    document.getElementById('sc-temp').textContent = p.facts.period;
    document.getElementById('sc-diam').textContent = p.facts.bfield;
    document.getElementById('sc-atmos').textContent = p.facts.radius;
    document.getElementById('sc-period').textContent = p.facts.distance;

    const primaryBtn = document.getElementById('btn-surface-skim');
    primaryBtn.textContent = '✦ 对齐灯塔脉冲扫射视角';
    primaryBtn.classList.remove('active');
    document.getElementById('btn-solar-overview').textContent = '重置视角';
  }

  _buildNebulaDock(presets, activeId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${p.id === activeId ? 'active' : ''}`;
      btn.dataset.nebula = p.id;
      btn.textContent = p.name;
      btn.title = `${p.name} · ${p.zhName}`;
      btn.addEventListener('click', () => this.cb.onSelectNebulaPreset(p.id));
      bar.appendChild(btn);
    });
  }

  updateNebulaUI(p) {
    if (this.activeSceneId !== 'nebula' || !p) return;
    document.getElementById('preset-subtitle').textContent = `${p.name} · ${p.zhName}`;
    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nebula === p.id);
    });

    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    card.classList.remove('is-surface-active');
    document.getElementById('sc-title').textContent = p.name;
    document.getElementById('sc-badge').textContent = p.badge;
    document.getElementById('sc-desc').textContent = p.facts.desc;

    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '星云类型';
      stats[1].querySelector('span').textContent = '物理尺度';
      stats[2].querySelector('span').textContent = '能源机制';
      stats[3].querySelector('span').textContent = '距离与星座';
    }
    document.getElementById('sc-temp').textContent = p.facts.type;
    document.getElementById('sc-diam').textContent = p.facts.diameter;
    document.getElementById('sc-atmos').textContent = p.facts.engine;
    document.getElementById('sc-period').textContent = p.facts.distance;

    const palLabels = ['Hubble SHO', '自然 Hα / O-III', 'JWST 红外'];
    const curPal = palLabels[Math.round(this.activeState?.palette || 0)] || palLabels[0];
    const primaryBtn = document.getElementById('btn-surface-skim');
    primaryBtn.textContent = `✦ 切换波段 · 当前 ${curPal}`;
    primaryBtn.classList.remove('active');
    document.getElementById('btn-solar-overview').textContent = '重置视角';
  }

  _buildTDEDock(presets, activeId) {
    const bar = document.getElementById('preset-bar');
    bar.innerHTML = '';
    presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn ${p.id === activeId ? 'active' : ''}`;
      btn.dataset.tde = p.id;
      btn.textContent = p.name;
      btn.title = `${p.name} · ${p.zhName}`;
      btn.addEventListener('click', () => this.cb.onSelectTDEPreset(p.id));
      bar.appendChild(btn);
    });
  }

  updateTDEUI(p) {
    if (this.activeSceneId !== 'tde' || !p) return;
    document.getElementById('preset-subtitle').textContent = `${p.name} · ${p.zhName}`;
    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tde === p.id);
    });

    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    card.classList.add('is-surface-active');
    document.getElementById('sc-title').textContent = p.name;
    document.getElementById('sc-badge').textContent = p.badge;
    document.getElementById('sc-desc').textContent = p.facts.desc;

    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '被撕裂恒星';
      stats[1].querySelector('span').textContent = '中心黑洞质量';
      stats[2].querySelector('span').textContent = '物质最终命运';
      stats[3].querySelector('span').textContent = '高能辐射特征';
    }
    document.getElementById('sc-temp').textContent = p.facts.star;
    document.getElementById('sc-diam').textContent = p.facts.bhMass;
    document.getElementById('sc-atmos').textContent = p.facts.fate;
    document.getElementById('sc-period').textContent = p.facts.peakLum;

    const primaryBtn = document.getElementById('btn-surface-skim');
    primaryBtn.textContent = '✦ 从头重播潮汐撕裂全过程';
    primaryBtn.classList.remove('active');
    document.getElementById('btn-solar-overview').textContent = '重置视角';
  }

  showScaleToast(text) {
    const el = document.getElementById('scale-warp-toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  updateSolarFocusUI(info) {
    if (this.activeSceneId !== 'solarsystem' || !info) return;
    const { body, moons, isSurfaceView, parentBody } = info;

    // Update top-left subtitle
    const modeTag = isSurfaceView ? '近轨表面模拟中' : (body.id === 'sun' ? '太阳系全景轨道视图' : '行星轨道观测中');
    document.getElementById('preset-subtitle').textContent =
      `${body.name} ${body.enName} · ${body.facts.category} · ${modeTag}`;

    // Highlight active primary planet (or moon's parent planet) in bottom dock
    const activePrimaryId = body.type === 'moon' ? body.parent : body.id;
    document.querySelectorAll('#preset-bar .preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.body === activePrimaryId);
    });

    // Dynamic Moon Sub-Dock
    const moonDock = document.getElementById('moon-dock');
    if (moons && moons.length > 0) {
      moonDock.style.display = 'flex';
      moonDock.innerHTML = `<span class="moon-dock-label">${parentBody ? parentBody.name : body.name}卫星</span>`;
      moons.forEach((m) => {
        const btn = document.createElement('button');
        btn.className = `moon-btn ${m.id === body.id ? 'active' : ''}`;
        btn.textContent = m.name;
        btn.addEventListener('click', () => this.cb.onFocusSolarBody(m.id, false));
        moonDock.appendChild(btn);
      });
    } else {
      moonDock.style.display = 'none';
    }

    // Planetary Surface Inspection Card
    const card = document.getElementById('surface-card');
    card.style.display = 'flex';
    card.classList.toggle('is-surface-active', isSurfaceView);

    const stats = card.querySelectorAll('.sc-stat');
    if (stats.length >= 4) {
      stats[0].querySelector('span').textContent = '表面温度';
      stats[1].querySelector('span').textContent = '赤道直径';
      stats[2].querySelector('span').textContent = '大气成分';
      stats[3].querySelector('span').textContent = '轨道周期';
    }

    document.getElementById('sc-title').textContent = `${body.name} · ${body.enName}`;
    document.getElementById('sc-badge').textContent = isSurfaceView ? '● 表面模拟 LOD 激活' : body.facts.category;
    document.getElementById('sc-desc').textContent = body.facts.surfaceDesc;
    document.getElementById('sc-temp').textContent = body.facts.temp;
    document.getElementById('sc-diam').textContent = body.facts.diameter;
    document.getElementById('sc-atmos').textContent = body.facts.atmosphere;
    document.getElementById('sc-period').textContent = body.facts.period;

    const skimBtn = document.getElementById('btn-surface-skim');
    skimBtn.textContent = isSurfaceView ? '✦ 已在近轨表面视角' : '✦ 放大进入表面近轨模拟';
    skimBtn.classList.toggle('active', isSurfaceView);
    document.getElementById('btn-solar-overview').textContent = '返回全景';
  }

  _updateRangeFill(input) {
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const val = parseFloat(input.value);
    const pct = ((val - min) / Math.max(max - min, 1e-6)) * 100;
    input.style.setProperty('--fill-pct', `${pct}%`);
  }

  _syncQualityButtons() {
    if (!this.activeState) return;
    document.querySelectorAll('#quality-segmented button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === this.activeState.quality);
    });
  }

  syncSingleControl(key) {
    if (!this.activeState) return;
    const ctrl = this.controls.get(key);
    const val = this.activeState[key];
    if (!ctrl || val === undefined) return;
    if (ctrl.type === 'slider') {
      ctrl.input.value = val;
      ctrl.valEl.textContent = ctrl.fmt(val);
      this._updateRangeFill(ctrl.input);
    } else if (ctrl.type === 'toggle') {
      ctrl.input.checked = !!val;
    } else if (ctrl.type === 'segmented') {
      ctrl.buttons.forEach((b) => {
        b.classList.toggle('active', String(val) === b.dataset.segVal);
      });
    }
  }

  syncFromState() {
    if (!this.activeState) return;
    for (const [key, ctrl] of this.controls.entries()) {
      const val = this.activeState[key];
      if (val === undefined) continue;
      if (ctrl.type === 'slider') {
        ctrl.input.value = val;
        ctrl.valEl.textContent = ctrl.fmt(val);
        this._updateRangeFill(ctrl.input);
      } else if (ctrl.type === 'toggle') {
        ctrl.input.checked = !!val;
      } else if (ctrl.type === 'segmented') {
        ctrl.buttons.forEach((b) => {
          b.classList.toggle('active', String(val) === b.dataset.segVal);
        });
      }
    }
    this._syncQualityButtons();
    this._syncPauseButton();
  }

  _syncPauseButton() {
    const btn = document.getElementById('btn-pause');
    if (!btn || !this.activeState) return;
    btn.classList.toggle('active', this.activeState.paused);
    btn.innerHTML = this.activeState.paused ? '▶' : '❚❚';
    btn.title = this.activeState.paused ? '继续模拟 (Space)' : '暂停模拟 (Space)';
  }

  _bindGlobalActions() {
    const drawer = document.getElementById('control-drawer');
    const toggleDrawerBtn = document.getElementById('btn-toggle-drawer');
    toggleDrawerBtn.addEventListener('click', () => {
      this.panelOpen = !this.panelOpen;
      drawer.classList.toggle('collapsed', !this.panelOpen);
      toggleDrawerBtn.textContent = this.panelOpen ? '收起参数 ›' : '‹ 展开参数';
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
      if (!this.activeState) return;
      this.activeState.paused = !this.activeState.paused;
      this._syncPauseButton();
    });

    const audioBtn = document.getElementById('btn-audio');
    audioBtn.addEventListener('click', () => {
      const enabled = this.cb.onToggleAudio();
      audioBtn.classList.toggle('active', enabled);
      audioBtn.title = enabled ? '静音深空声景' : '开启深空声景 (WebAudio)';
    });

    document.getElementById('btn-reset').addEventListener('click', () => this.cb.onResetCamera());
    document.getElementById('btn-screenshot').addEventListener('click', () => this.cb.onScreenshot());

    document.getElementById('btn-surface-skim').addEventListener('click', () => this.cb.onSpecialAction('surfaceSkim'));
    document.getElementById('btn-solar-overview').addEventListener('click', () => this.cb.onSpecialAction('solarOverview'));

    const cinemaBtn = document.getElementById('btn-cinema');
    const restoreBtn = document.getElementById('btn-restore-hud');
    const setCinema = (val) => {
      this.cinemaMode = val;
      document.body.classList.toggle('cinema-mode', val);
      cinemaBtn.classList.toggle('active', val);
    };
    cinemaBtn.addEventListener('click', () => setCinema(!this.cinemaMode));
    restoreBtn.addEventListener('click', () => setCinema(false));
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.activeState) {
          this.activeState.paused = !this.activeState.paused;
          this._syncPauseButton();
        }
      } else if (e.code === 'KeyH') {
        this.cinemaMode = !this.cinemaMode;
        document.body.classList.toggle('cinema-mode', this.cinemaMode);
        document.getElementById('btn-cinema').classList.toggle('active', this.cinemaMode);
      } else if (e.code === 'KeyR') {
        this.cb.onResetCamera();
      } else if (e.code === 'Escape') {
        this.toggleAtlasModal(false);
      }
    });
  }

  renderTelemetry(items) {
    const bar = document.getElementById('telemetry-bar');
    if (!bar || !items) return;
    // Update values without tearing down DOM if item count matches
    if (bar.children.length !== items.length * 2 - 1) {
      bar.innerHTML = items.map((it, idx) => `
        <div class="tel-item">
          <span class="tel-label">${it.label}</span>
          <span class="tel-val ${it.accent ? 'tel-accent' : ''}">${it.value}</span>
        </div>
        ${idx < items.length - 1 ? '<div class="tel-divider"></div>' : ''}
      `).join('');
    } else {
      const telItems = bar.querySelectorAll('.tel-item');
      items.forEach((it, idx) => {
        const el = telItems[idx];
        el.querySelector('.tel-label').textContent = it.label;
        const valEl = el.querySelector('.tel-val');
        valEl.textContent = it.value;
        valEl.classList.toggle('tel-accent', !!it.accent);
      });
    }
  }
}
