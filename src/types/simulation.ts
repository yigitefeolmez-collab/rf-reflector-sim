export type ScenarioMode = 'desktop' | 'room' | 'rubble';

export type SurfaceType =
  | 'flat'
  | 'parabolic'
  | 'cylindrical'
  | 'corner'
  | 'metasurface'
  | 'fabry_perot';

export type MaterialId =
  | 'copper'
  | 'aluminum'
  | 'steel'
  | 'galvanized'
  | 'conductive_paint';

export type DielectricId = 'glass' | 'fr4' | 'plexiglass' | 'air';

export type WallMaterialId = 'none' | 'glass' | 'brick' | 'concrete';

export type PhaseQuantization = 'continuous' | '3bit' | '2bit' | '1bit';

export type SarSubMode = 'phone_beacon' | 'bioradar';

export type RubbleMoisture = 'dry' | 'damp' | 'wet';

export type RebarDensity = 'none' | 'low' | 'medium' | 'dense';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SimulationConfig {
  mode: ScenarioMode;
  surfaceType: SurfaceType;
  material: MaterialId;
  frequencyMHz: number;
  ambientRsrpDbm: number;

  // Geometry in meters
  width: number;
  height: number;
  focalLength: number;
  cornerAngleDeg: number;
  yawDeg: number;
  pitchDeg: number;
  surfaceRoughnessMm: number;

  // Metasurface / RIS parameters
  risRows: number;
  risCols: number;
  risQuantization: PhaseQuantization;
  risAutoLock: boolean;
  risSteerAzimuthDeg: number;
  risSteerElevationDeg: number;

  // Fabry-Pérot (Mirror + Dielectric + Slotted Metal Grid) parameters
  fpDielectric: DielectricId;
  fpCavityMm: number;
  fpFrontReflectivity: number;

  // Incoming wave direction (from base station toward reflector)
  sourceAzimuthDeg: number;
  sourceElevationDeg: number;

  // Target phone / survivor position in meters
  targetX: number;
  targetY: number;
  targetZ: number;

  // Obstacle wall (for room dead-zone simulation)
  wallMaterial: WallMaterialId;
  wallX: number;
  wallZ: number;
  wallWidth: number;
  wallHeight: number;

  // Rubble / SAR parameters
  sarSubMode: SarSubMode;
  rubbleDepthM: number;
  rubbleMoisture: RubbleMoisture;
  rebarDensity: RebarDensity;
  voidFractionPct: number;
  radarTxPowerDbm: number;

  // Visualization options
  showHeatmap: boolean;
  showRays: boolean;
  showWavefronts: boolean;
  showPhaseOverlay: boolean;
  coherentInterference: boolean;
}

export interface Facet {
  pos: Vec3;
  normal: Vec3;
  area: number;
  u: number;
  v: number;
  row: number;
  col: number;
  phaseShiftRad: number;
}

export interface RayPath {
  hitPoint: Vec3;
  sourcePoint: Vec3;
  endPoint: Vec3;
  hitsNearTarget: boolean;
  occluded: boolean;
}

export interface HeatmapData {
  nx: number;
  nz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yPlane: number;
  valuesDbm: Float32Array;
  minDbm: number;
  maxDbm: number;
}

export interface PolarPoint {
  angleDeg: number;
  gainDb: number;
  rsrpDbm: number;
}

export interface FrequencySweepPoint {
  frequencyMHz: number;
  gainDb: number;
  boostedRsrpDbm: number;
}

export interface FabryPerotDiagnostics {
  resonanceFactor: number;
  idealCavityMm: number;
  cavityGainDb: number;
  beamSharpeningDeg: number;
}

export interface VitalWaveSample {
  t: number;
  signal: number;
  noise: number;
}

export interface SarMetrics {
  concreteLossDb: number;
  rebarLossDb: number;
  totalOneWayRubbleLossDb: number;
  breathingSnrDb: number;
  heartbeatSnrDb: number;
  maxDetectionDepthM: number;
  detectedStatus: 'strong' | 'weak' | 'lost';
  vitalWaveform: VitalWaveSample[];
}

export interface SimulationResult {
  wavelengthM: number;
  reflectionAmplitude: number;
  reflectionEfficiencyPct: number;
  apertureSqM: number;
  electricalAperture: number;
  surfaceCenterY: number;

  // Target metrics
  unoccludedAmbientDbm: number;
  baselineRsrpDbm: number;
  boostedRsrpDbm: number;
  netGainDb: number;
  directBlocked: boolean;
  baselineBars: number;
  boostedBars: number;
  speedMultiplier: number;

  // Optional domain diagnostics
  fabryPerot?: FabryPerotDiagnostics;
  sar?: SarMetrics;

  // Spatial visualizations
  heatmap: HeatmapData;
  rays: RayPath[];
  polarPattern: PolarPoint[];
  facetsPreview: Facet[];
  computeTimeMs: number;
}

export interface SavedTestRun {
  id: string;
  name: string;
  timestamp: string;
  config: SimulationConfig;
  baselineRsrpDbm: number;
  boostedRsrpDbm: number;
  netGainDb: number;
}
