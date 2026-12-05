// Volumetric Supernova Remnant & Emission Nebula Catalog + Presets

export const NEBULA_DEFAULT_STATE = {
  density: 1.05,          // Volumetric gas optical density
  turbulence: 1.0,        // Multi-scale FBM shock filament turbulence
  ionization: 1.10,       // UV photo-ionization rim & core luminosity
  expansionSpeed: 1.0,    // Gas evolution / shock drift speed
  palette: 0,             // 0 = Hubble SHO / Classic, 1 = Natural H-alpha/O-III, 2 = JWST Infrared
  paused: false,
  autoOrbit: true,
  autoOrbitSpeed: 0.08,
  exposure: 1.08,
  bloomIntensity: 0.76,
  anamorphicFlare: 0.38,
  chromaticAberration: 0.14,
  filmGrain: 0.10,
  quality: 'high',
};

export const NEBULA_PRESETS = {
  crab: {
    id: 'crab',
    typeId: 0,
    name: 'Crab Nebula (M1)',
    zhName: '蟹状星云 · 超新星遗迹',
    badge: 'SN 1054 · FILAMENT SHELL',
    camDist: 13.8,
    camPhi: 1.28,
    params: { density: 1.08, turbulence: 1.15, ionization: 1.10, palette: 1, exposure: 1.05, bloomIntensity: 0.55 },
    facts: {
      type: '核心坍缩超新星遗迹 (SNR)',
      diameter: '~11 ly (正以 1,500 km/s 膨胀)',
      distance: '6,500 ly (Taurus · 金牛座)',
      engine: '中心 Crab Pulsar 驱动同步辐射青蓝核心',
      desc: '公元 1054 年宋代史书记载「天关客星」超新星爆发的遗迹。内部为高速电子激发的青蓝色同步辐射云，外层缠绕着如丝网般炽热发光的氢/氧电离冲击波纤维。',
    },
  },
  pillars: {
    id: 'pillars',
    typeId: 1,
    name: 'Pillars of Creation (M16)',
    zhName: '创生之柱 · 鹰状星云分子柱',
    badge: 'M16 · PHOTOEVAPORATION',
    camDist: 12.8,
    camPhi: 1.48,
    params: { density: 1.15, turbulence: 1.08, ionization: 1.05, palette: 0, exposure: 1.06, bloomIntensity: 0.48 },
    facts: {
      type: '巨分子云电离柱与恒星摇篮',
      diameter: '左侧主柱高约 4 ~ 5 ly',
      distance: '6,500 ~ 7,000 ly (Serpens · 巨蛇座)',
      engine: '上方炽热 O/B 星团紫外辐射雕刻光致蒸发边缘',
      desc: '哈勃与韦伯望远镜最负盛名的星际雕塑。致密的暗色冷分子氢与尘埃柱在强紫外辐射侵蚀下耸立，边缘泛起金色与青绿色电离辉光，柱顶正孕育新生原恒星。',
    },
  },
  ring: {
    id: 'ring',
    typeId: 2,
    name: 'Ring Nebula (M57)',
    zhName: '环状星云 · 行星状星云',
    badge: 'M57 · IONIZED SHELL',
    camDist: 14.2,
    camPhi: 1.18,
    params: { density: 1.05, turbulence: 0.95, ionization: 1.15, palette: 1, exposure: 1.06, bloomIntensity: 0.52 },
    facts: {
      type: '类太阳恒星晚年抛射的行星状星云',
      diameter: '~2.6 ly (三维桶状电离气壳)',
      distance: '2,570 ly (Lyra · 天琴座)',
      engine: '中心 120,000 K 炽热白矮星紫外电离',
      desc: '一颗类太阳恒星耗尽核燃料后向外抛出的膨胀气壳。内腔被高能紫外电离呈幽蓝青绿（O-III），外缘则是较冷的炽红与琥珀色氢/氮（Hα/N-II）发光冲击环，中央闪耀着致密白矮星。',
    },
  },
};
