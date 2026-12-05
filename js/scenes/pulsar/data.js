// Pulsar Magnetosphere & Neutron Star Catalog + Presets

export const PULSAR_DEFAULT_STATE = {
  spinSpeed: 1.0,          // Visual rotation speed (slowed from real 30-716 Hz for observation)
  obliquity: 32,           // Magnetic axis tilt angle alpha relative to spin axis (degrees)
  beamIntensity: 1.15,     // Twin relativistic synchrotron lighthouse beams brightness
  fieldDensity: 1.0,       // 3D dipole magnetic field lines brightness
  nebulaIntensity: 1.0,    // Chandra-style X-ray Pulsar Wind Nebula (PWN) torus & jet
  paused: false,
  autoOrbit: true,
  autoOrbitSpeed: 0.08,
  exposure: 1.08,
  bloomIntensity: 0.88,
  anamorphicFlare: 0.72,
  chromaticAberration: 0.22,
  filmGrain: 0.10,
  quality: 'high',
};

export const PULSAR_PRESETS = {
  crab: {
    id: 'crab',
    name: 'Crab Pulsar',
    zhName: '蟹状星云脉冲星 (PSR B0531+21)',
    badge: '30.2 Hz · X-RAY PWN',
    params: {
      spinSpeed: 1.0,
      obliquity: 36,
      beamIntensity: 1.20,
      fieldDensity: 1.05,
      nebulaIntensity: 1.15,
      exposure: 1.08,
      bloomIntensity: 0.90,
      anamorphicFlare: 0.75,
    },
    facts: {
      period: '33.5 ms (每秒自转 30.2 圈)',
      bfield: '~3.8 × 10¹² Gauss',
      radius: '~10 km (质量 ~1.4 M☉)',
      distance: '6,500 ly (Taurus · 金牛座 M1)',
      desc: '公元 1054 年超新星爆发遗留的年轻中子星。倾斜的磁偶极子驱动两束相对论同步辐射灯塔光束周期扫过宇宙，周围环绕钱德拉 X 射线望远镜拍到的标志性脉冲星风星云环。',
    },
  },
  millisecond: {
    id: 'millisecond',
    name: 'PSR J1748 (毫秒脉冲星)',
    zhName: '极速毫秒脉冲星 (PSR J1748-2446ad)',
    badge: '716 Hz · MILLISECOND',
    params: {
      spinSpeed: 2.35,
      obliquity: 52,
      beamIntensity: 1.35,
      fieldDensity: 0.85,
      nebulaIntensity: 0.65,
      exposure: 1.04,
      bloomIntensity: 0.96,
      anamorphicFlare: 0.88,
    },
    facts: {
      period: '1.396 ms (每秒狂转 716 圈!)',
      bfield: '~10⁸ ~ 10⁹ Gauss (吸积再生)',
      radius: '~16 km (赤道线速度达 24% 光速)',
      distance: '18,000 ly (Terzan 5 球状星团)',
      desc: '已知自转最快的脉冲星之一，曾通过吸积伴星物质被「加速再生」至每秒 716 转，大倾角磁轴使双极射电脉冲如高速宇宙灯塔般扫射星空。',
    },
  },
  magnetar: {
    id: 'magnetar',
    name: 'SGR 1806 (强磁星)',
    zhName: '极端强磁星 (Magnetar SGR 1806-20)',
    badge: '10¹⁵ G · MAGNETAR',
    params: {
      spinSpeed: 0.42,
      obliquity: 22,
      beamIntensity: 0.85,
      fieldDensity: 1.55,
      nebulaIntensity: 1.30,
      exposure: 1.10,
      bloomIntensity: 1.05,
      anamorphicFlare: 0.62,
    },
    facts: {
      period: '7.56 s (强磁制动慢速自转)',
      bfield: '~10¹⁵ Gauss (宇宙最强磁场)',
      radius: '~12 km (磁场强度达地球的千万亿倍)',
      distance: '28,000 ly (Sagittarius · 人马座)',
      desc: '宇宙中磁场最极端的致密天体，扭曲紧绷的磁力线网络储存着惊人磁能，星震断裂时可释放比太阳十万年辐射总和更猛烈的伽马射线巨耀斑。',
    },
  },
};
