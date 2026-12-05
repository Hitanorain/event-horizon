// Milky Way Barred Spiral Galaxy (SBbc) Catalog, Landmarks & Camera Presets

export const GALAXY_DEFAULT_STATE = {
  timeScale: 1.0,
  paused: false,
  armTwist: 1.0,           // Spiral winding pitch multiplier (0.5 - 1.8)
  barStrength: 1.0,        // Central Galactic Bar prominence (0.0 - 1.5)
  dustOpacity: 0.90,       // Dark interstellar dust lanes visibility
  nebulaBrightness: 0.42,  // Subtle unresolved starlight sheen & H-II knots (non-foggy!)
  starDensity: 1.0,        // Fraction of 155,000 stars rendered (0.25 - 1.0)
  starSize: 0.92,          // Crisp pinpoint HDR star size multiplier
  showHalo: true,          // Globular clusters + Large & Small Magellanic Clouds
  showLandmarks: true,     // Interactive 3D galactic landmark markers
  autoOrbit: true,
  autoOrbitSpeed: 0.055,
  exposure: 1.08,
  bloomIntensity: 0.56,
  anamorphicFlare: 0.36,
  chromaticAberration: 0.12,
  filmGrain: 0.07,
  quality: 'high',
};

// Coordinate scale: 1 world unit = 1,000 light-years (1 kly)
// Milky Way radius ~ 52 kly (diameter ~ 105,000 ly); Solar System at ~ 26 kly on inner Orion Spur
export const GALAXY_LANDMARKS = [
  {
    id: 'overview',
    name: '银河全景',
    enName: 'Milky Way Overview',
    category: 'SBbc 棒旋星系',
    pos: [0, 0, 0],
    camDist: 108,
    camTheta: 0.62,
    camPhi: 0.92,
    isPointLandmark: false,
    facts: {
      distCore: '全景 · 直径 ~10.5 万光年',
      mass: '~1.15 万亿太阳质量 (含暗物质晕)',
      stars: '1,000 ~ 4,000 亿颗恒星',
      age: '~136 亿年',
      desc: '银河系是一座拥有中央恒星棒、四条主旋臂与猎户支臂的棒旋星系，暗物质晕主导外盘呈平坦自转曲线。',
    },
  },
  {
    id: 'edgeon',
    name: '侧视银盘',
    enName: 'Edge-On Dust Rift',
    category: '银盘与暗尘埃带',
    pos: [0, 0, 0],
    camDist: 92,
    camTheta: 1.18,
    camPhi: 1.51, // Almost equatorial edge-on!
    isPointLandmark: false,
    facts: {
      distCore: '银盘厚度 ~1,000 光年 (核球 ~1.2 万光年)',
      mass: '分子云与星际尘埃占星际介质主干',
      stars: '银晕球状星团环绕银盘上下方',
      age: '银心核球以古老红巨星为主',
      desc: '侧视银河可见扁平的银盘、微隆的花生状银心核球，以及横贯银道面吸收星光的暗色分子尘埃裂带。',
    },
  },
  {
    id: 'core',
    name: '银心 Sgr A*',
    enName: 'Galactic Core',
    category: '中央银棒与核球',
    pos: [0, 0, 0],
    camDist: 28,
    camTheta: 0.35,
    camPhi: 1.12,
    isPointLandmark: true,
    facts: {
      distCore: '0 光年 (银河系引力中心)',
      mass: '中心黑洞 Sgr A* ~430 万太阳质量',
      stars: '恒星数密度高达太阳附近的数百万倍',
      age: '古老恒星族群 + 中央分子带恒星暴',
      desc: '长约 2.7 万光年的中央恒星棒与炽亮核球，深处潜伏着超大质量黑洞人马座 A*，周围环绕着极高密度的古老恒星群。',
    },
  },
  {
    id: 'solar',
    name: '太阳系位置',
    enName: 'Solar System · Orion Spur',
    category: '猎户座本地支臂',
    // Solar System at r = 26 kly along Orion Spur
    pos: [18.5, 0.25, 18.3],
    camDist: 14.5,
    camTheta: 0.78, // Looking right across Solar System inward toward the blazing Galactic Core!
    camPhi: 1.44,
    isPointLandmark: true,
    facts: {
      distCore: '约 2.6 万光年 (8.0 kpc)',
      mass: '公转速度 ~230 km/s',
      stars: '位于英仙臂与船底-人马臂之间的猎户支臂内缘',
      age: '银河年 (绕银心一周) ≈ 2.25 亿年',
      desc: '我们的太阳系正位于猎户支臂内缘，距银心约 2.6 万光年。由此望向银心方向，便是地球夏夜横跨天际的璀璨银河。',
    },
  },
  {
    id: 'perseus',
    name: '英仙主旋臂',
    enName: 'Perseus Arm',
    category: '高能恒星诞生区',
    pos: [-26.0, 0.0, 17.5],
    camDist: 24,
    camTheta: -0.95,
    camPhi: 1.18,
    isPointLandmark: true,
    facts: {
      distCore: '约 3.1 万光年 (银河系两条主旋臂之一)',
      mass: '富含巨分子云与电离氢 H-II 区',
      stars: '密集分布炽热蓝白色 O/B 型超巨星',
      age: '密度波压缩气体持续触发新生恒星暴',
      desc: '英仙臂是银河系最宏伟的主旋臂之一，螺旋密度波前缘压缩星际气体，孕育出成串蓝白超巨星与粉红发射星云。',
    },
  },
  {
    id: 'magellanic',
    name: '麦哲伦星云',
    enName: 'Magellanic Clouds',
    category: '银晕伴星系 (LMC / SMC)',
    pos: [-42.0, -30.0, -28.0],
    camDist: 44,
    camTheta: -2.25,
    camPhi: 1.24,
    isPointLandmark: true,
    facts: {
      distCore: '约 16 ~ 20 万光年 (南天银晕)',
      mass: '大麦哲伦云 ~1,380 亿太阳质量',
      stars: '不规则矮伴星系，含蜘蛛星云等剧烈恒星形成区',
      age: '受银河系潮汐引力牵引形成麦哲伦星流',
      desc: '大、小麦哲伦云是环绕银河系运行的著名矮伴星系，远眺可见它们悬停在南银晕深空，背景则是横陈的银河系全盘。',
    },
  },
];

export const LANDMARK_BY_ID = Object.fromEntries(GALAXY_LANDMARKS.map((l) => [l.id, l]));
