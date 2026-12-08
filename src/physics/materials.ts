import {
  DielectricId,
  MaterialId,
  RebarDensity,
  RubbleMoisture,
  SimulationConfig,
  SurfaceType,
  WallMaterialId,
} from '../types/simulation';

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  shortName: string;
  conductivitySm: number; // S/m
  color: string;
  metalness: number;
  roughness: number;
  notes: string;
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  copper: {
    id: 'copper',
    name: 'Bakır Levha / Bant',
    shortName: 'Bakır',
    conductivitySm: 5.96e7,
    color: '#d97b48',
    metalness: 0.92,
    roughness: 0.22,
    notes: 'En yüksek RF iletkenliği, düşük yüzey direnci.',
  },
  aluminum: {
    id: 'aluminum',
    name: 'Alüminyum Plaka / Folyo',
    shortName: 'Alüminyum',
    conductivitySm: 3.77e7,
    color: '#cfd8e3',
    metalness: 0.9,
    roughness: 0.25,
    notes: 'Hafif, ekonomik ve yüksek yansıtıcılık.',
  },
  galvanized: {
    id: 'galvanized',
    name: 'Galvanizli Çelik Sac',
    shortName: 'Galvaniz',
    conductivitySm: 1.0e7,
    color: '#9fb0c2',
    metalness: 0.85,
    roughness: 0.36,
    notes: 'Dış mekan ve pencere panelleri için dayanıklı.',
  },
  steel: {
    id: 'steel',
    name: 'Paslanmaz Çelik',
    shortName: 'Çelik',
    conductivitySm: 1.45e6,
    color: '#8894a3',
    metalness: 0.84,
    roughness: 0.32,
    notes: 'Mekanik dayanımı yüksek, GHz bandında hafif kayıplı.',
  },
  conductive_paint: {
    id: 'conductive_paint',
    name: 'İletken Karbon / Nikel Boya',
    shortName: 'İletken Boya',
    conductivitySm: 1.0e4,
    color: '#3f4754',
    metalness: 0.45,
    roughness: 0.65,
    notes: '3D baskı üstüne sürülür; yüksek frekansta yüzey kaybı artar.',
  },
};

export interface DielectricSpec {
  id: DielectricId;
  name: string;
  epsilonR: number;
  lossTangent: number;
  color: string;
  opacity: number;
}

export const DIELECTRICS: Record<DielectricId, DielectricSpec> = {
  glass: {
    id: 'glass',
    name: 'Cam (Ayna Katmanı)',
    epsilonR: 6.2,
    lossTangent: 0.008,
    color: '#38bdf8',
    opacity: 0.32,
  },
  fr4: {
    id: 'fr4',
    name: 'FR-4 PCB / Fiberglas',
    epsilonR: 4.4,
    lossTangent: 0.018,
    color: '#34d399',
    opacity: 0.35,
  },
  plexiglass: {
    id: 'plexiglass',
    name: 'Pleksiglas / Akrilik',
    epsilonR: 2.6,
    lossTangent: 0.005,
    color: '#bae6fd',
    opacity: 0.24,
  },
  air: {
    id: 'air',
    name: 'Hava Boşluğu',
    epsilonR: 1.0,
    lossTangent: 0.0,
    color: '#94a3b8',
    opacity: 0.08,
  },
};

export interface WallMaterialSpec {
  id: WallMaterialId;
  name: string;
  attenuationDb: number;
  color: string;
  opacity: number;
}

export const WALL_MATERIALS: Record<WallMaterialId, WallMaterialSpec> = {
  none: {
    id: 'none',
    name: 'Engel Yok (Açık Görüş)',
    attenuationDb: 0,
    color: '#475569',
    opacity: 0,
  },
  glass: {
    id: 'glass',
    name: 'Çift Cam / Low-E Pencere',
    attenuationDb: 4,
    color: '#38bdf8',
    opacity: 0.28,
  },
  brick: {
    id: 'brick',
    name: 'Tuğla Duvar (-10 dB)',
    attenuationDb: 10,
    color: '#c2593f',
    opacity: 0.72,
  },
  concrete: {
    id: 'concrete',
    name: 'Betonarme Kolon / Duvar (-16 dB)',
    attenuationDb: 16,
    color: '#64748b',
    opacity: 0.85,
  },
};

export interface FrequencyBand {
  mhz: number;
  label: string;
  tech: string;
}

export const FREQUENCY_BANDS: FrequencyBand[] = [
  { mhz: 800, label: '800 MHz', tech: '4G B20' },
  { mhz: 900, label: '900 MHz', tech: '3G/4G B8' },
  { mhz: 1800, label: '1800 MHz', tech: '4.5G B3' },
  { mhz: 2100, label: '2100 MHz', tech: '4.5G B1' },
  { mhz: 2600, label: '2600 MHz', tech: '4.5G B7' },
  { mhz: 3500, label: '3500 MHz', tech: '5G n78' },
];

export const SAR_FREQUENCY_BANDS: FrequencyBand[] = [
  { mhz: 433, label: '433 MHz', tech: 'ISM/SAR' },
  { mhz: 800, label: '800 MHz', tech: '4G B20' },
  { mhz: 900, label: '900 MHz', tech: '2G/4G' },
  { mhz: 1200, label: '1200 MHz', tech: 'SAR Radar' },
  { mhz: 1800, label: '1800 MHz', tech: '4.5G B3' },
  { mhz: 2400, label: '2400 MHz', tech: 'WiFi/BT' },
];

export const SURFACE_LABELS: Record<SurfaceType, { name: string; desc: string }> = {
  parabolic: {
    name: 'Parabolik Çanak',
    desc: 'Gelen dalgayı 3B odak noktasına toplar; telefon arkası veya oda içi yüksek kazanç.',
  },
  cylindrical: {
    name: 'Silindirik Parabol',
    desc: 'Tek eksende odaklar; telefon geniş bir bölgede hareket ettiğinde kararlı kalır.',
  },
  corner: {
    name: 'Köşe Yansıtıcı (Corner)',
    desc: 'İki açılı kanat ile dalgayı geniş açı aralığından geri odaklar.',
  },
  flat: {
    name: 'Düz Metal Plaka',
    desc: 'Ayna yasasıyla yönlendirir; geniş ölçekli pasif duvar/pencere panelleri için temel form.',
  },
  metasurface: {
    name: 'Pasif Metasurface (RIS)',
    desc: 'Düz panel üzerinde faz kodlaması ile sinyali mekanik eğim olmadan ölü bölgeye büker.',
  },
  fabry_perot: {
    name: 'Fabry-Pérot (Ayna+Metal)',
    desc: 'Arka metal ayna + cam/dielektrik katman + ön ızgara metal ile rezonanslı kırılma ve yüksek isabetli odaklama.',
  },
};

export interface PresetSpec {
  id: string;
  name: string;
  badge: string;
  description: string;
  config: SimulationConfig;
}

const DEFAULT_EXTRA: Pick<
  SimulationConfig,
  | 'fpDielectric'
  | 'fpCavityMm'
  | 'fpFrontReflectivity'
  | 'sarSubMode'
  | 'rubbleDepthM'
  | 'rubbleMoisture'
  | 'rebarDensity'
  | 'voidFractionPct'
  | 'radarTxPowerDbm'
> = {
  fpDielectric: 'glass',
  fpCavityMm: 23.2,
  fpFrontReflectivity: 0.72,
  sarSubMode: 'bioradar',
  rubbleDepthM: 1.6,
  rubbleMoisture: 'damp',
  rebarDensity: 'medium',
  voidFractionPct: 18,
  radarTxPowerDbm: 20,
};

export const PRESETS: PresetSpec[] = [
  {
    id: 'desktop-parabolic',
    name: 'Masaüstü Parabolik Çanak',
    badge: 'Masaüstü · 2.1 GHz',
    description: '28 cm bakır çanak, odak noktasındaki telefona (18 cm) sinyal odaklar.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'desktop',
      surfaceType: 'parabolic',
      material: 'copper',
      frequencyMHz: 2100,
      ambientRsrpDbm: -106,
      width: 0.28,
      height: 0.28,
      focalLength: 0.18,
      cornerAngleDeg: 90,
      yawDeg: 0,
      pitchDeg: 0,
      surfaceRoughnessMm: 0.2,
      risRows: 10,
      risCols: 10,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 0,
      risSteerElevationDeg: 0,
      sourceAzimuthDeg: 0,
      sourceElevationDeg: 0,
      targetX: 0,
      targetY: 0.14,
      targetZ: 0.18,
      wallMaterial: 'none',
      wallX: -0.22,
      wallZ: 0.18,
      wallWidth: 0.25,
      wallHeight: 0.35,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
  {
    id: 'desktop-corner',
    name: 'Masaüstü 90° Köşe Yansıtıcı',
    badge: 'Masaüstü · 1.8 GHz',
    description: 'Telefon standı arkasına konan katlanabilir alüminyum köşe yansıtıcı.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'desktop',
      surfaceType: 'corner',
      material: 'aluminum',
      frequencyMHz: 1800,
      ambientRsrpDbm: -105,
      width: 0.26,
      height: 0.24,
      focalLength: 0.16,
      cornerAngleDeg: 90,
      yawDeg: 0,
      pitchDeg: 0,
      surfaceRoughnessMm: 0.25,
      risRows: 10,
      risCols: 10,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 0,
      risSteerElevationDeg: 0,
      sourceAzimuthDeg: 10,
      sourceElevationDeg: 0,
      targetX: 0.02,
      targetY: 0.12,
      targetZ: 0.16,
      wallMaterial: 'none',
      wallX: -0.22,
      wallZ: 0.18,
      wallWidth: 0.25,
      wallHeight: 0.35,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
  {
    id: 'room-panel-bounce',
    name: 'Pencere/Duvar Yönlendirici Panel',
    badge: 'Oda · 2.6 GHz',
    description: 'Beton duvar arkasındaki ölü bölgeye pencere kenarından sinyal sekmeli alüminyum panel.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'room',
      surfaceType: 'cylindrical',
      material: 'aluminum',
      frequencyMHz: 2600,
      ambientRsrpDbm: -102,
      width: 1.0,
      height: 1.0,
      focalLength: 1.8,
      cornerAngleDeg: 90,
      yawDeg: 22,
      pitchDeg: 0,
      surfaceRoughnessMm: 0.4,
      risRows: 12,
      risCols: 12,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 45,
      risSteerElevationDeg: 0,
      sourceAzimuthDeg: 0,
      sourceElevationDeg: 5,
      targetX: 1.35,
      targetY: 0.9,
      targetZ: 1.35,
      wallMaterial: 'concrete',
      wallX: 1.25,
      wallZ: 2.35,
      wallWidth: 1.6,
      wallHeight: 2.4,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
  {
    id: 'room-ris-metasurface',
    name: 'Akıllı Pasif Metasurface (RIS)',
    badge: 'Oda · 3.5 GHz 5G',
    description: 'Duvara düz asılan 2-bit faz kodlu metasurface, 5G dalgasını duvar arkasındaki ölü bölgeye büker.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'room',
      surfaceType: 'metasurface',
      material: 'copper',
      frequencyMHz: 3500,
      ambientRsrpDbm: -100,
      width: 1.1,
      height: 1.1,
      focalLength: 1.8,
      cornerAngleDeg: 90,
      yawDeg: 0,
      pitchDeg: 0,
      surfaceRoughnessMm: 0.15,
      risRows: 14,
      risCols: 14,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 42,
      risSteerElevationDeg: -4,
      sourceAzimuthDeg: -10,
      sourceElevationDeg: 6,
      targetX: 1.35,
      targetY: 0.9,
      targetZ: 1.45,
      wallMaterial: 'concrete',
      wallX: 1.25,
      wallZ: 2.4,
      wallWidth: 1.7,
      wallHeight: 2.4,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
  {
    id: 'room-fabry-perot',
    name: 'Ayna + Metal Fabry-Pérot Panel',
    badge: 'Oda · 2.6 GHz',
    description: 'Cam ayna + ön bakır ızgara ile rezonanslı kırılma sağlayan yüksek isabetli odaklayıcı panel.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'room',
      surfaceType: 'fabry_perot',
      material: 'copper',
      frequencyMHz: 2600,
      ambientRsrpDbm: -103,
      width: 0.95,
      height: 0.95,
      focalLength: 1.6,
      cornerAngleDeg: 90,
      yawDeg: 22,
      pitchDeg: -2,
      surfaceRoughnessMm: 0.15,
      risRows: 12,
      risCols: 12,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 40,
      risSteerElevationDeg: 0,
      fpDielectric: 'glass',
      fpCavityMm: 23.2,
      fpFrontReflectivity: 0.74,
      sourceAzimuthDeg: 0,
      sourceElevationDeg: 4,
      targetX: 1.3,
      targetY: 0.9,
      targetZ: 1.35,
      wallMaterial: 'concrete',
      wallX: 1.25,
      wallZ: 2.35,
      wallWidth: 1.6,
      wallHeight: 2.4,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
  {
    id: 'sar-phone-beacon',
    name: 'Enkaz Altı Telefon Arama',
    badge: 'SAR · 900 MHz',
    description: '1.8 m nemli beton enkaz altındaki zayıf telefon sinyalini üstteki çanak ile tespit eder.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'rubble',
      sarSubMode: 'phone_beacon',
      surfaceType: 'parabolic',
      material: 'aluminum',
      frequencyMHz: 900,
      ambientRsrpDbm: -110,
      width: 0.9,
      height: 0.9,
      focalLength: 0.45,
      cornerAngleDeg: 90,
      yawDeg: 0,
      pitchDeg: 0,
      surfaceRoughnessMm: 0.3,
      risRows: 12,
      risCols: 12,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 0,
      risSteerElevationDeg: 0,
      sourceAzimuthDeg: 0,
      sourceElevationDeg: 0,
      targetX: 0.15,
      targetY: 0.25,
      targetZ: 0.1,
      wallMaterial: 'none',
      wallX: 0,
      wallZ: 0,
      wallWidth: 1.0,
      wallHeight: 1.0,
      rubbleDepthM: 1.8,
      rubbleMoisture: 'damp',
      rebarDensity: 'medium',
      voidFractionPct: 20,
      radarTxPowerDbm: 20,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
  {
    id: 'sar-bioradar-fp',
    name: 'Telefonsuz Biyoradar + Ayna/Metal',
    badge: 'SAR · 1.2 GHz',
    description: 'Şarjı bitmiş kişi için nefes/kalp mikro-Doppler radarını cam+metal rezonatör ile enkaz altına odaklar.',
    config: {
      ...DEFAULT_EXTRA,
      mode: 'rubble',
      sarSubMode: 'bioradar',
      surfaceType: 'fabry_perot',
      material: 'copper',
      frequencyMHz: 1200,
      ambientRsrpDbm: -112,
      width: 0.85,
      height: 0.85,
      focalLength: 0.5,
      cornerAngleDeg: 90,
      yawDeg: 0,
      pitchDeg: 0,
      surfaceRoughnessMm: 0.15,
      risRows: 12,
      risCols: 12,
      risQuantization: '2bit',
      risAutoLock: true,
      risSteerAzimuthDeg: 0,
      risSteerElevationDeg: 0,
      fpDielectric: 'glass',
      fpCavityMm: 50.2,
      fpFrontReflectivity: 0.76,
      sourceAzimuthDeg: 0,
      sourceElevationDeg: 0,
      targetX: 0.1,
      targetY: 0.25,
      targetZ: -0.05,
      wallMaterial: 'none',
      wallX: 0,
      wallZ: 0,
      wallWidth: 1.0,
      wallHeight: 1.0,
      rubbleDepthM: 1.6,
      rubbleMoisture: 'damp',
      rebarDensity: 'medium',
      voidFractionPct: 15,
      radarTxPowerDbm: 22,
      showHeatmap: true,
      showRays: true,
      showWavefronts: true,
      showPhaseOverlay: true,
      coherentInterference: false,
    },
  },
];

const MU0 = 4 * Math.PI * 1e-7;
const Z0 = 376.730313668;
const C0 = 299792458;

/**
 * Computes physical amplitude reflection coefficient |R| combining
 * skin-depth conductor ohmic loss and Ruze surface roughness scattering loss.
 */
export function computeReflectionAmplitude(
  materialId: MaterialId,
  frequencyMHz: number,
  roughnessMm: number,
): number {
  const spec = MATERIALS[materialId];
  const fHz = Math.max(1e6, frequencyMHz * 1e6);
  const lambdaM = C0 / fHz;

  const rs = Math.sqrt((Math.PI * fHz * MU0) / spec.conductivitySm);
  const conductorAmp = Math.max(0.5, 1 - (2 * rs) / Z0);

  const sigmaH = Math.max(0, roughnessMm * 1e-3);
  const ruzeExponent = -0.5 * Math.pow((4 * Math.PI * sigmaH) / lambdaM, 2);
  const roughnessAmp = Math.exp(Math.max(-6, ruzeExponent));

  return Math.max(0.1, Math.min(0.999, conductorAmp * roughnessAmp));
}

/**
 * Computes Fabry-Pérot (back metal mirror + dielectric spacer + front slotted metal grid)
 * cavity resonance power gain G_FP(theta) and ideal half-wavelength cavity thickness.
 */
export function computeFabryPerotResponse(
  config: Pick<
    SimulationConfig,
    'fpDielectric' | 'fpCavityMm' | 'fpFrontReflectivity' | 'frequencyMHz'
  >,
  angleRad: number,
  backMirrorAmp: number,
): {
  powerGain: number;
  amplitudeFactor: number;
  idealCavityMm: number;
  cavityGainDb: number;
} {
  const diel = DIELECTRICS[config.fpDielectric];
  const lambdaM = C0 / (Math.max(100, config.frequencyMHz) * 1e6);
  const nEff = Math.sqrt(diel.epsilonR);
  const idealCavityMm = (lambdaM / (2 * nEff)) * 1000;

  const hMeters = Math.max(0.002, config.fpCavityMm * 1e-3);
  const sinTheta = Math.sin(angleRad);
  const cosInternal = Math.sqrt(
    Math.max(0.05, diel.epsilonR - sinTheta * sinTheta),
  );

  // Round-trip electrical phase inside the dielectric cavity + pi phase shift on metal grid
  const delta = (4 * Math.PI * hMeters * cosInternal) / lambdaM;

  // Dielectric loss per round trip
  const alpha = (Math.PI * nEff * diel.lossTangent) / lambdaM;
  const roundTripLoss = Math.exp(-2 * alpha * hMeters);

  const r1 = Math.max(0.25, Math.min(0.94, config.fpFrontReflectivity));
  const rb = Math.max(0.4, Math.min(0.998, backMirrorAmp * roundTripLoss));

  const denom = 1 + Math.pow(r1 * rb, 2) - 2 * r1 * rb * Math.cos(delta);
  const rawGain = (1 - r1 * r1) / Math.max(0.04, denom);
  // Cap realistic finite-aperture cavity gain at ~6.5x (+8.1 dB)
  const powerGain = Math.max(0.2, Math.min(6.5, rawGain));

  return {
    powerGain,
    amplitudeFactor: Math.sqrt(powerGain),
    idealCavityMm,
    cavityGainDb: 10 * Math.log10(powerGain),
  };
}

/**
 * Computes one-way RF attenuation (dB) through multi-layered concrete/rubble + rebar mesh.
 */
export function computeRubbleAttenuation(
  frequencyMHz: number,
  depthM: number,
  moisture: RubbleMoisture,
  rebarDensity: RebarDensity,
  voidFractionPct: number,
): {
  concreteLossDb: number;
  rebarLossDb: number;
  totalOneWayLossDb: number;
} {
  const fGhz = Math.max(0.3, frequencyMHz / 1000);
  const d = Math.max(0.1, depthM);

  // Concrete bulk attenuation (dB/m) rises with frequency and moisture
  const baseDbPerM: Record<RubbleMoisture, number> = {
    dry: 5.5,
    damp: 10.5,
    wet: 18.0,
  };
  const freqExponent = moisture === 'wet' ? 0.92 : moisture === 'damp' ? 0.82 : 0.72;
  const dbPerM = baseDbPerM[moisture] * Math.pow(fGhz, freqExponent);
  const voidScale = 1 - 0.65 * Math.max(0, Math.min(0.6, voidFractionPct / 100));
  const concreteLossDb = dbPerM * d * voidScale;

  // Rebar grid acts like a waveguide below cutoff when lambda > 2 * spacing
  const spacingMap: Record<RebarDensity, number> = {
    none: 10,
    low: 0.25,
    medium: 0.15,
    dense: 0.08,
  };
  let rebarLossDb = 0;
  if (rebarDensity !== 'none') {
    const s = spacingMap[rebarDensity];
    const lambdaM = C0 / (Math.max(100, frequencyMHz) * 1e6);
    const cutoffRatio = lambdaM / (2 * s);
    // Below cutoff (low freq through tight rebar): steep attenuation; above cutoff: scattering loss
    const cutoffPenalty = cutoffRatio > 1 ? 10 * (cutoffRatio - 1) : 0;
    const baseScatter = rebarDensity === 'dense' ? 8.5 : rebarDensity === 'medium' ? 5.0 : 2.5;
    rebarLossDb = Math.min(28, baseScatter + cutoffPenalty);
  }

  return {
    concreteLossDb,
    rebarLossDb,
    totalOneWayLossDb: concreteLossDb + rebarLossDb,
  };
}
