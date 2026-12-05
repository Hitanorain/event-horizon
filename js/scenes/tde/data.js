// Tidal Disruption Event (TDE) Catalog & Presets

export const TDE_DEFAULT_STATE = {
  phase: 0.62,             // 0.0 (intact incoming star) -> 1.0 (full tidal accretion disk + unbound tail)
  autoPlay: true,          // Smoothly evolves & loops the tidal disruption lifecycle
  timeScale: 0.75,         // Playback speed
  tidalStretch: 1.05,      // Spaghettification stream spread & shear intensity
  starTemp: 4400,          // Stellar core plasma temperature (K)
  shockGlow: 1.10,         // Pericenter & stream self-intersection relativistic shock flash
  showRocheRing: true,     // Subtle dashed Roche Limit boundary circle
  paused: false,
  autoOrbit: true,
  autoOrbitSpeed: 0.07,
  exposure: 0.98,
  bloomIntensity: 0.68,
  anamorphicFlare: 0.65,
  chromaticAberration: 0.18,
  filmGrain: 0.10,
  quality: 'high',
};

export const TDE_PRESETS = {
  sunlike: {
    id: 'sunlike',
    name: 'Sun-like Star TDE',
    zhName: '类太阳恒星潮汐撕裂 (AT 2019qiz)',
    badge: '1 M☉ · ROCHE DISRUPTION',
    params: {
      phase: 0.62,
      tidalStretch: 1.05,
      starTemp: 4400,
      shockGlow: 1.10,
      exposure: 0.98,
      bloomIntensity: 0.68,
    },
    facts: {
      star: '1.0 M☉ 类太阳 G 型主序星',
      bhMass: '~10⁶ ~ 10⁷ M☉ 超大质量黑洞',
      fate: '约 50% 物质落入吸积盘 · 50% 甩入星际空间',
      peakLum: '峰值光度超越整个宿主星系 (X 射线 / 紫外耀发)',
      desc: '当恒星轨道闯入黑洞洛希极限（Roche Limit）内，潮汐引力梯度瞬间撕碎恒星并将其「意大利面化」拉成炽热等离子体长流，近心点剧烈自相交激波迅速卷成耀眼的偏心吸积盘。',
    },
  },
  redgiant: {
    id: 'redgiant',
    name: 'Red Giant Stripping',
    zhName: '红巨星外包层潮汐剥离',
    badge: 'RED GIANT · ENVELOPE STRIP',
    params: {
      phase: 0.56,
      tidalStretch: 1.38,
      starTemp: 3600,
      shockGlow: 1.05,
      exposure: 1.08,
      bloomIntensity: 0.88,
    },
    facts: {
      star: '蓬松红巨星 (半径可达太阳数十倍)',
      bhMass: '~10⁷ M☉ 超大质量黑洞',
      fate: '松散外层气体剧烈剥离，致密氦核可能幸存逃逸',
      peakLum: '持续数年的缓慢红橙色潮汐吸积余晖',
      desc: '红巨星由于包层极其蓬松，在距离黑洞更远的位置就率先越过洛希极限，绵长炽红的气体洪流被剥离缠绕成壮观的火焰丝带。',
    },
  },
  bluegiant: {
    id: 'bluegiant',
    name: 'Blue Supergiant TDE',
    zhName: '蓝超巨星极端高能撕裂',
    badge: 'O-STAR · RELATIVISTIC FLARE',
    params: {
      phase: 0.68,
      tidalStretch: 1.12,
      starTemp: 15000,
      shockGlow: 1.45,
      exposure: 1.02,
      bloomIntensity: 0.94,
    },
    facts: {
      star: '大质量 O/B 型炽热蓝超巨星',
      bhMass: '~5 × 10⁶ M☉ 旋转超大质量黑洞',
      fate: '超爱丁顿极限吸积，触发相对论激波与强紫外/X 射线暴',
      peakLum: '蓝白色高能电离吸积激波盘',
      desc: '大质量高温蓝星坠入黑洞洛希极限，撕裂产生的超高速等离子体流在近心点发生强烈相对论进动自碰撞，释放出耀眼的蓝白色高能电离闪耀。',
    },
  },
};
