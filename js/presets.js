// Curated cinematic & astrophysical presets for Event Horizon

export const DEFAULT_STATE = {
  // Black hole physics
  mass: 1.0,              // Relative mass (scales Schwarzschild radius Rs)
  spin: 0.90,             // Kerr dimensionless spin a* (0.0 to 0.998)
  lensing: 1.0,           // Gravitational lensing multiplier (1.0 = GR exact)
  doppler: 0.80,          // Relativistic Doppler beaming & redshift strength

  // Accretion disk
  diskDensity: 1.05,      // Volumetric opacity & brightness
  diskOuterRadius: 9.5,   // Outer disk radius in base Rs units
  diskThickness: 0.30,    // Vertical flare thickness
  diskTemp: 5400,         // Base peak plasma temperature in Kelvin (2200 - 22000)
  diskTurbulence: 1.12,   // Plasma filament turbulence contrast
  diskSpeed: 1.0,         // Orbital rotation speed multiplier
  jetIntensity: 0.0,      // Relativistic Blandford-Znajek polar jets (0 - 1.6)

  // Surrounding celestial bodies & deep space
  showPlanet: true,       // Orbiting Miller-like ocean/ice exoplanet
  showCompanion: false,   // Orbiting companion star (triggers Einstein ring)
  showGalaxy: true,       // Distant background spiral galaxy for lensing
  orbitSpeed: 1.0,        // Celestial bodies orbital speed
  starDensity: 1.10,      // Background starfield density
  nebulaIntensity: 0.90,  // Milky Way & nebula brightness

  // Optics & Cinema
  exposure: 1.02,
  bloomIntensity: 0.68,
  anamorphicFlare: 0.65,
  chromaticAberration: 0.22,
  filmGrain: 0.13,
  timeScale: 1.0,
  paused: false,
  autoOrbit: true,
  autoOrbitSpeed: 0.11,
  quality: 'high',        // 'performance' | 'high' | 'ultra'

  // Camera target (framed wide so entire accretion disk & lensed arches fit cleanly)
  camDistance: 33.5,
  camTheta: 0.52,
  camPhi: 1.42,           // ~81.5 deg from pole (classic Gargantua grazing angle)
  camFov: 46,
};

export const PRESETS = {
  gargantua: {
    id: 'gargantua',
    name: 'Gargantua',
    subtitle: 'Interstellar · 极速旋转超大质量黑洞',
    params: {
      mass: 1.00,
      spin: 0.94,
      lensing: 1.0,
      doppler: 0.56,
      diskDensity: 1.08,
      diskOuterRadius: 9.8,
      diskThickness: 0.28,
      diskTemp: 5100,
      diskTurbulence: 1.15,
      diskSpeed: 1.0,
      jetIntensity: 0.0,
      showPlanet: true,
      showCompanion: false,
      showGalaxy: true,
      orbitSpeed: 1.0,
      starDensity: 1.15,
      nebulaIntensity: 0.85,
      exposure: 1.02,
      bloomIntensity: 0.70,
      anamorphicFlare: 0.78,
      chromaticAberration: 0.20,
      filmGrain: 0.13,
      camDistance: 33.5,
      camPhi: 1.43,
      camFov: 46,
    },
  },
  m87: {
    id: 'm87',
    name: 'M87*',
    subtitle: 'EHT 观测原型 · 炽热同步辐射与相对论喷流',
    params: {
      mass: 1.15,
      spin: 0.90,
      lensing: 1.0,
      doppler: 0.96,
      diskDensity: 1.12,
      diskOuterRadius: 8.8,
      diskThickness: 0.44,
      diskTemp: 3100,
      diskTurbulence: 1.32,
      diskSpeed: 0.85,
      jetIntensity: 1.10,
      showPlanet: false,
      showCompanion: false,
      showGalaxy: false,
      orbitSpeed: 0.6,
      starDensity: 0.95,
      nebulaIntensity: 0.62,
      exposure: 1.04,
      bloomIntensity: 0.78,
      anamorphicFlare: 0.42,
      chromaticAberration: 0.25,
      filmGrain: 0.16,
      camDistance: 37.5,
      camPhi: 1.18,
      camFov: 45,
    },
  },
  cygnus: {
    id: 'cygnus',
    name: 'Cygnus X-1',
    subtitle: '天鹅座 X-1 · 炽白蓝巨星伴星 X 射线双星',
    params: {
      mass: 0.92,
      spin: 0.98,
      lensing: 1.0,
      doppler: 0.88,
      diskDensity: 1.02,
      diskOuterRadius: 9.2,
      diskThickness: 0.32,
      diskTemp: 15500,
      diskTurbulence: 1.24,
      diskSpeed: 1.50,
      jetIntensity: 0.46,
      showPlanet: false,
      showCompanion: true,
      showGalaxy: true,
      orbitSpeed: 1.25,
      starDensity: 1.22,
      nebulaIntensity: 1.12,
      exposure: 0.96,
      bloomIntensity: 0.72,
      anamorphicFlare: 0.68,
      chromaticAberration: 0.24,
      filmGrain: 0.12,
      camDistance: 32.5,
      camPhi: 1.34,
      camFov: 47,
    },
  },
  einstein: {
    id: 'einstein',
    name: 'Einstein Lens',
    subtitle: '引力透镜效应 · 爱因斯坦环与背景星系畸变',
    params: {
      mass: 1.20,
      spin: 0.25,
      lensing: 1.12,
      doppler: 0.65,
      diskDensity: 0.14,
      diskOuterRadius: 7.2,
      diskThickness: 0.18,
      diskTemp: 6400,
      diskTurbulence: 0.85,
      diskSpeed: 0.75,
      jetIntensity: 0.0,
      showPlanet: true,
      showCompanion: true,
      showGalaxy: true,
      orbitSpeed: 1.05,
      starDensity: 1.45,
      nebulaIntensity: 1.22,
      exposure: 1.12,
      bloomIntensity: 0.56,
      anamorphicFlare: 0.32,
      chromaticAberration: 0.18,
      filmGrain: 0.10,
      camDistance: 38.0,
      camPhi: 1.46,
      camFov: 46,
    },
  },
  quasar: {
    id: 'quasar',
    name: 'Quasar 3C 273',
    subtitle: '极亮类星体 · 双极螺旋喷流与高能电离吸积盘',
    params: {
      mass: 1.08,
      spin: 0.995,
      lensing: 1.0,
      doppler: 1.02,
      diskDensity: 1.24,
      diskOuterRadius: 10.8,
      diskThickness: 0.42,
      diskTemp: 11200,
      diskTurbulence: 1.35,
      diskSpeed: 1.28,
      jetIntensity: 1.38,
      showPlanet: false,
      showCompanion: true,
      showGalaxy: true,
      orbitSpeed: 0.9,
      starDensity: 1.05,
      nebulaIntensity: 1.05,
      exposure: 0.94,
      bloomIntensity: 0.86,
      anamorphicFlare: 0.88,
      chromaticAberration: 0.30,
      filmGrain: 0.14,
      camDistance: 41.0,
      camPhi: 1.28,
      camFov: 48,
    },
  },
};

// Compute Bardeen-Press-Teukolsky prograde ISCO radius in units of Schwarzschild radius Rs (= 2M)
export function computeISCOinRs(spin) {
  const a = Math.max(0, Math.min(0.998, spin));
  const oneMinusA2 = Math.max(1e-6, 1 - a * a);
  const z1 = 1 + Math.cbrt(oneMinusA2) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const rIscoM = 3 + z2 - Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2)));
  return rIscoM * 0.5;
}
