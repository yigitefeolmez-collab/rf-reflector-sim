import {
  FabryPerotDiagnostics,
  Facet,
  FrequencySweepPoint,
  HeatmapData,
  PolarPoint,
  RayPath,
  SarMetrics,
  SimulationConfig,
  SimulationResult,
  Vec3,
  VitalWaveSample,
} from '../types/simulation';
import {
  computeFabryPerotResponse,
  computeReflectionAmplitude,
  computeRubbleAttenuation,
  DIELECTRICS,
  WALL_MATERIALS,
} from './materials';
import {
  generateFacets,
  getIncomingWaveVectors,
  getSurfaceCenterY,
  rotateLocalToWorld,
} from './surfaceGeometry';

const C0 = 299792458;
const DEG2RAD = Math.PI / 180;

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-9) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function segmentHitsWall(p1: Vec3, p2: Vec3, config: SimulationConfig): boolean {
  if (config.wallMaterial === 'none') return false;
  const dz = p2.z - p1.z;
  if (Math.abs(dz) < 1e-7) return false;
  const t = (config.wallZ - p1.z) / dz;
  if (t <= 0.001 || t >= 0.999) return false;

  const xHit = p1.x + t * (p2.x - p1.x);
  const yHit = p1.y + t * (p2.y - p1.y);
  const halfW = config.wallWidth * 0.5;
  return (
    xHit >= config.wallX - halfW &&
    xHit <= config.wallX + halfW &&
    yHit >= 0 &&
    yHit <= config.wallHeight
  );
}

export function rayFromPointToSourceHitsWall(
  point: Vec3,
  toSource: Vec3,
  config: SimulationConfig,
): boolean {
  if (config.wallMaterial === 'none') return false;
  if (Math.abs(toSource.z) < 1e-7) return false;
  const t = (config.wallZ - point.z) / toSource.z;
  if (t <= 0.001) return false;

  const xHit = point.x + t * toSource.x;
  const yHit = point.y + t * toSource.y;
  const halfW = config.wallWidth * 0.5;
  return (
    xHit >= config.wallX - halfW &&
    xHit <= config.wallX + halfW &&
    yHit >= 0 &&
    yHit <= config.wallHeight
  );
}

export interface PointFieldEvaluation {
  baselineRsrpDbm: number;
  boostedRsrpDbm: number;
  netGainDb: number;
  reflectedPower: number;
  directBlocked: boolean;
}

/**
 * Evaluates Physical Optics (Huygens-Fresnel) reflected + direct field at a 3D point.
 */
export function evaluateFieldAtPoint(
  point: Vec3,
  facets: Facet[],
  config: SimulationConfig,
  reflectionAmp: number,
  lambdaM: number,
  kIn: Vec3,
  toSource: Vec3,
): PointFieldEvaluation {
  const k0 = (2 * Math.PI) / lambdaM;
  const wallAttenDb =
    config.mode === 'rubble' ? 0 : WALL_MATERIALS[config.wallMaterial].attenuationDb;
  const wallAmpFactor = Math.pow(10, -wallAttenDb / 20);

  const directBlocked =
    config.mode === 'rubble' ? false : rayFromPointToSourceHitsWall(point, toSource, config);
  const directAmp = directBlocked ? wallAmpFactor : 1.0;
  const directPhase = k0 * dot(kIn, point);
  const eDirRe = directAmp * Math.cos(directPhase);
  const eDirIm = directAmp * Math.sin(directPhase);

  const isFP = config.surfaceType === 'fabry_perot';
  let eRefRe = 0;
  let eRefIm = 0;

  for (let i = 0; i < facets.length; i++) {
    const f = facets[i];
    const cosInc = dot(f.normal, toSource);
    if (cosInc <= 0.02) continue;

    const rx = point.x - f.pos.x;
    const ry = point.y - f.pos.y;
    const rz = point.z - f.pos.z;
    const distSq = rx * rx + ry * ry + rz * rz;
    const dist = Math.sqrt(distSq);
    if (dist < 1e-4) continue;

    const rHatX = rx / dist;
    const rHatY = ry / dist;
    const rHatZ = rz / dist;
    const cosOut = f.normal.x * rHatX + f.normal.y * rHatY + f.normal.z * rHatZ;
    if (cosOut <= 0.0) continue;

    let pathAmp = reflectionAmp;
    if (config.mode !== 'rubble' && config.wallMaterial !== 'none') {
      if (rayFromPointToSourceHitsWall(f.pos, toSource, config)) {
        pathAmp *= wallAmpFactor;
      }
      if (segmentHitsWall(f.pos, point, config)) {
        pathAmp *= wallAmpFactor;
      }
    }

    // Fabry-Pérot angularly selective dielectric cavity resonance enhancement
    if (isFP) {
      const thetaOut = Math.acos(Math.max(0, Math.min(1, cosOut)));
      const fp = computeFabryPerotResponse(config, thetaOut, reflectionAmp);
      pathAmp *= fp.amplitudeFactor;
    }

    const dEff = Math.sqrt(distSq + f.area / Math.PI);
    const obliquity = 0.5 * (cosInc + cosOut) * Math.sqrt(cosInc);
    const mag = (pathAmp * f.area * obliquity) / (lambdaM * dEff);

    const incPhase = k0 * dot(kIn, f.pos);
    const totalPhase = incPhase + f.phaseShiftRad + k0 * dist;

    eRefRe += mag * Math.cos(totalPhase);
    eRefIm += mag * Math.sin(totalPhase);
  }

  const directPower = eDirRe * eDirRe + eDirIm * eDirIm;
  const refPower = eRefRe * eRefRe + eRefIm * eRefIm;
  let totalPower: number;
  if (config.coherentInterference) {
    const totRe = eDirRe + eRefRe;
    const totIm = eDirIm + eRefIm;
    totalPower = totRe * totRe + totIm * totIm;
  } else {
    totalPower = directPower + refPower;
  }

  const baselineRsrpDbm =
    config.ambientRsrpDbm + 10 * Math.log10(Math.max(1e-9, directPower));
  const boostedRsrpDbm =
    config.ambientRsrpDbm + 10 * Math.log10(Math.max(1e-9, totalPower));

  return {
    baselineRsrpDbm,
    boostedRsrpDbm,
    netGainDb: boostedRsrpDbm - baselineRsrpDbm,
    reflectedPower: refPower,
    directBlocked,
  };
}

export function rsrpToSignalBars(rsrpDbm: number): number {
  if (rsrpDbm >= -85) return 5;
  if (rsrpDbm >= -95) return 4;
  if (rsrpDbm >= -105) return 3;
  if (rsrpDbm >= -114) return 2;
  return 1;
}

export function estimateSpeedMultiplier(baselineDbm: number, boostedDbm: number): number {
  const noiseFloorDbm = -118;
  const snrBefore = Math.pow(10, (baselineDbm - noiseFloorDbm) / 10);
  const snrAfter = Math.pow(10, (boostedDbm - noiseFloorDbm) / 10);
  const capBefore = Math.log2(1 + Math.max(0.05, snrBefore));
  const capAfter = Math.log2(1 + Math.max(0.05, snrAfter));
  return Math.max(0.1, capAfter / capBefore);
}

function buildFabryPerotDiagnostics(
  config: SimulationConfig,
  reflectionAmp: number,
): FabryPerotDiagnostics | undefined {
  if (config.surfaceType !== 'fabry_perot') return undefined;
  const fp0 = computeFabryPerotResponse(config, 0, reflectionAmp);
  // Find half-power angle where gain drops to half of boresight gain
  let halfAngle = 45;
  for (let deg = 2; deg <= 85; deg += 2) {
    const g = computeFabryPerotResponse(config, deg * DEG2RAD, reflectionAmp).powerGain;
    if (g <= fp0.powerGain * 0.5) {
      halfAngle = deg;
      break;
    }
  }
  return {
    resonanceFactor: fp0.powerGain,
    idealCavityMm: fp0.idealCavityMm,
    cavityGainDb: fp0.cavityGainDb,
    beamSharpeningDeg: halfAngle * 2,
  };
}

/**
 * Evaluates directional reflector gain (dBi-equivalent focus boost over an isotropic handheld)
 * toward a buried target point in rubble SAR mode.
 */
function evaluateSarDirectionalGainDb(
  target: Vec3,
  facets: Facet[],
  config: SimulationConfig,
  reflectionAmp: number,
  lambdaM: number,
): number {
  const centerY = getSurfaceCenterY(config);
  const beamDir = rotateLocalToWorld(
    { x: 0, y: 0, z: 1 },
    config.yawDeg,
    config.pitchDeg,
    90,
  );
  // Illuminating wave travels along reflector boresight
  const toSource: Vec3 = { x: beamDir.x, y: beamDir.y, z: beamDir.z };
  const kIn: Vec3 = { x: -beamDir.x, y: -beamDir.y, z: -beamDir.z };

  const ev = evaluateFieldAtPoint(
    target,
    facets,
    config,
    reflectionAmp,
    lambdaM,
    kIn,
    toSource,
  );
  // Convert coherent Huygens-Fresnel field power at target distance into directional gain (dB)
  const dist = Math.max(0.4, Math.hypot(target.x, target.y - centerY, target.z));
  const freeSpaceSpreadFactor = 1 / (dist * dist);
  const normalizedRef = ev.reflectedPower / Math.max(1e-6, freeSpaceSpreadFactor * 0.12);
  const rawGainDb = 10 * Math.log10(Math.max(0.25, normalizedRef));
  return Math.max(-4, Math.min(24, rawGainDb));
}

function runRubbleSarSimulation(
  config: SimulationConfig,
  lambdaM: number,
  reflectionAmp: number,
  t0: number,
): SimulationResult {
  const surfaceCenterY = getSurfaceCenterY(config);
  const survivorPos: Vec3 = { x: config.targetX, y: 0.25, z: config.targetZ };
  const facets = generateFacets(config);

  const reflectorGainDb = evaluateSarDirectionalGainDb(
    survivorPos,
    facets,
    config,
    reflectionAmp,
    lambdaM,
  );

  // Slant depth inside concrete/rubble from entry plane (y = rubbleDepthM) to survivor (y = 0.25)
  const verticalDrop = Math.max(0.3, surfaceCenterY - survivorPos.y);
  const horizOffset = Math.hypot(survivorPos.x, survivorPos.z);
  const slantFactor = Math.hypot(verticalDrop, horizOffset) / verticalDrop;
  const effectiveRubbleDistM = Math.max(0.35, (config.rubbleDepthM - 0.15) * slantFactor);
  const airDistM = Math.max(0.5, Math.hypot(survivorPos.x, surfaceCenterY - survivorPos.y, survivorPos.z));

  const atten = computeRubbleAttenuation(
    config.frequencyMHz,
    effectiveRubbleDistM,
    config.rubbleMoisture,
    config.rebarDensity,
    config.voidFractionPct,
  );

  const fsplDb = 20 * Math.log10((4 * Math.PI * airDistM) / lambdaM);
  const rxNoiseFloorDbm = -122;

  let baselineRsrpDbm: number;
  let boostedRsrpDbm: number;
  let breathingSnrDb: number;
  let heartbeatSnrDb: number;
  let maxDetectionDepthM = 0.4;
  let detectedStatus: SarMetrics['detectedStatus'];

  if (config.sarSubMode === 'phone_beacon') {
    const phoneBeaconErpDbm = -16; // Weak emergency/paging burst from buried handset
    baselineRsrpDbm = phoneBeaconErpDbm - fsplDb - atten.totalOneWayLossDb;
    boostedRsrpDbm = baselineRsrpDbm + reflectorGainDb;
    breathingSnrDb = Math.max(0, boostedRsrpDbm - rxNoiseFloorDbm);
    heartbeatSnrDb = 0;

    for (let d = 0.4; d <= 6.0; d += 0.1) {
      const a = computeRubbleAttenuation(
        config.frequencyMHz,
        d * slantFactor,
        config.rubbleMoisture,
        config.rebarDensity,
        config.voidFractionPct,
      );
      const rx = phoneBeaconErpDbm - fsplDb - a.totalOneWayLossDb + reflectorGainDb;
      if (rx >= -120) maxDetectionDepthM = Number(d.toFixed(1));
    }

    detectedStatus =
      boostedRsrpDbm >= -106 ? 'strong' : boostedRsrpDbm >= -120 ? 'weak' : 'lost';
  } else {
    // Biyoradar (telefonsuz): two-way radar equation + chest micro-Doppler modulation
    const twoWayFsplDb = 2 * fsplDb + 8; // Radar 1/R^4 spreading penalty
    // Micro-Doppler modulation efficiency improves at shorter wavelengths (4*pi*dx/lambda)
    const modBreathDb = Math.min(0, 20 * Math.log10(Math.min(1, (4 * Math.PI * 0.005) / lambdaM)));
    const modHeartDb = Math.min(0, 20 * Math.log10(Math.min(1, (4 * Math.PI * 0.0005) / lambdaM)));
    const clutterSuppressionDb = Math.max(0, reflectorGainDb * 0.45);

    const baselineEchoDbm =
      config.radarTxPowerDbm - twoWayFsplDb - 2 * atten.totalOneWayLossDb + modBreathDb;
    const boostedEchoDbm = baselineEchoDbm + 2 * reflectorGainDb;

    const effectiveNoiseFloor = rxNoiseFloorDbm + 14 - clutterSuppressionDb;
    breathingSnrDb = boostedEchoDbm - effectiveNoiseFloor;
    heartbeatSnrDb = breathingSnrDb + (modHeartDb - modBreathDb);

    baselineRsrpDbm = baselineEchoDbm;
    boostedRsrpDbm = boostedEchoDbm;

    for (let d = 0.4; d <= 6.0; d += 0.1) {
      const a = computeRubbleAttenuation(
        config.frequencyMHz,
        d * slantFactor,
        config.rubbleMoisture,
        config.rebarDensity,
        config.voidFractionPct,
      );
      const snr =
        config.radarTxPowerDbm -
        twoWayFsplDb -
        2 * a.totalOneWayLossDb +
        modBreathDb +
        2 * reflectorGainDb -
        effectiveNoiseFloor;
      if (snr >= 5.5) maxDetectionDepthM = Number(d.toFixed(1));
    }

    detectedStatus = breathingSnrDb >= 12 ? 'strong' : breathingSnrDb >= 5 ? 'weak' : 'lost';
  }

  // Deterministic 60-sample vital waveform (10s window) for biyoradar chart
  const vitalWaveform: VitalWaveSample[] = [];
  const snrLinear = Math.pow(10, Math.max(-12, Math.min(30, breathingSnrDb)) / 20);
  const noiseAmp = 1 / Math.max(0.25, snrLinear);
  for (let i = 0; i < 60; i++) {
    const t = (i / 59) * 10;
    const breath = Math.sin(2 * Math.PI * 0.28 * t);
    const heart = 0.22 * Math.sin(2 * Math.PI * 1.15 * t + 0.4);
    // Deterministic pseudo-noise from high-frequency harmonics
    const pseudoNoise =
      noiseAmp *
      (0.55 * Math.sin(i * 12.9898) + 0.45 * Math.cos(i * 78.233));
    vitalWaveform.push({
      t: Number(t.toFixed(2)),
      signal: Number((breath + heart + pseudoNoise).toFixed(3)),
      noise: Number(pseudoNoise.toFixed(3)),
    });
  }

  // Surface scan heatmap at top of rubble (y = rubbleDepthM + 0.03)
  // Models moving the overhead reflector across (x, z) to pinpoint the survivor
  const nx = 42;
  const nz = 42;
  const minX = -1.8;
  const maxX = 1.8;
  const minZ = -1.8;
  const maxZ = 1.8;
  const valuesDbm = new Float32Array(nx * nz);
  let minDbm = Infinity;
  let maxDbm = -Infinity;

  const fastFacets = generateFacets(config, 10, 10);
  for (let iz = 0; iz < nz; iz++) {
    const scanZ = minZ + (iz / (nz - 1)) * (maxZ - minZ);
    for (let ix = 0; ix < nx; ix++) {
      const scanX = minX + (ix / (nx - 1)) * (maxX - minX);
      // Relative position of survivor in scanner coordinates when scanner sits at (scanX, scanZ)
      const relSurvivor: Vec3 = {
        x: survivorPos.x - scanX,
        y: survivorPos.y,
        z: survivorPos.z - scanZ,
      };
      const localGain = evaluateSarDirectionalGainDb(
        relSurvivor,
        fastFacets,
        config,
        reflectionAmp,
        lambdaM,
      );
      const dHoriz = Math.hypot(relSurvivor.x, relSurvivor.z);
      const localSlant = Math.hypot(verticalDrop, dHoriz) / verticalDrop;
      const localAtten = computeRubbleAttenuation(
        config.frequencyMHz,
        Math.max(0.35, (config.rubbleDepthM - 0.15) * localSlant),
        config.rubbleMoisture,
        config.rebarDensity,
        config.voidFractionPct,
      );
      const cellVal =
        config.sarSubMode === 'phone_beacon'
          ? -16 - fsplDb - localAtten.totalOneWayLossDb + localGain
          : config.radarTxPowerDbm -
            (2 * fsplDb + 8) -
            2 * localAtten.totalOneWayLossDb +
            2 * localGain;

      valuesDbm[iz * nx + ix] = cellVal;
      if (cellVal < minDbm) minDbm = cellVal;
      if (cellVal > maxDbm) maxDbm = cellVal;
    }
  }

  // Downward 3D penetration rays from reflector to survivor plane
  const beamDir = rotateLocalToWorld(
    { x: 0, y: 0, z: 1 },
    config.yawDeg,
    config.pitchDeg,
    90,
  );
  const rayFacets = generateFacets(config, 4, 4);
  const rays: RayPath[] = [];
  const step = Math.max(1, Math.floor(rayFacets.length / 16));
  for (let i = 0; i < rayFacets.length; i += step) {
    const f = rayFacets[i];
    let outDir: Vec3;
    if (config.surfaceType === 'metasurface' && config.risAutoLock) {
      outDir = normalize({
        x: survivorPos.x - f.pos.x,
        y: survivorPos.y - f.pos.y,
        z: survivorPos.z - f.pos.z,
      });
    } else if (config.surfaceType === 'parabolic') {
      // Parabolic convergence toward focal region projected down into rubble
      const focusTarget: Vec3 = {
        x: beamDir.x * (config.rubbleDepthM + 0.35),
        y: survivorPos.y,
        z: beamDir.z * (config.rubbleDepthM + 0.35),
      };
      outDir = normalize({
        x: focusTarget.x - f.pos.x * 0.45,
        y: focusTarget.y - f.pos.y,
        z: focusTarget.z - f.pos.z * 0.45,
      });
    } else {
      outDir = normalize(beamDir);
    }

    const tFloor = (0.15 - f.pos.y) / Math.min(-0.15, outDir.y);
    const endPoint: Vec3 = {
      x: f.pos.x + outDir.x * tFloor,
      y: 0.15,
      z: f.pos.z + outDir.z * tFloor,
    };
    const distToSurvivor = Math.hypot(
      endPoint.x - survivorPos.x,
      endPoint.z - survivorPos.z,
    );
    rays.push({
      sourcePoint: { x: f.pos.x, y: f.pos.y + 0.35, z: f.pos.z },
      hitPoint: f.pos,
      endPoint,
      hitsNearTarget: distToSurvivor < 0.45,
      occluded: config.rebarDensity === 'dense',
    });
  }

  // Polar pattern slice along X-Y downward cone (-90 to +90 deg from vertical)
  const polarPattern: PolarPoint[] = [];
  for (let angleDeg = -90; angleDeg <= 90; angleDeg += 5) {
    const rad = angleDeg * DEG2RAD;
    const probe: Vec3 = {
      x: airDistM * Math.sin(rad),
      y: surfaceCenterY - airDistM * Math.cos(rad),
      z: config.targetZ,
    };
    const g = evaluateSarDirectionalGainDb(probe, fastFacets, config, reflectionAmp, lambdaM);
    polarPattern.push({
      angleDeg,
      gainDb: g,
      rsrpDbm: baselineRsrpDbm + g,
    });
  }

  const apertureSqM =
    config.surfaceType === 'parabolic'
      ? Math.PI * (config.width * 0.5) * (config.height * 0.5)
      : config.width * config.height;

  const computeTimeMs = Math.round((performance.now() - t0) * 10) / 10;

  return {
    wavelengthM: lambdaM,
    reflectionAmplitude: reflectionAmp,
    reflectionEfficiencyPct: reflectionAmp * reflectionAmp * 100,
    apertureSqM,
    electricalAperture: apertureSqM / (lambdaM * lambdaM),
    surfaceCenterY,
    unoccludedAmbientDbm: config.ambientRsrpDbm,
    baselineRsrpDbm,
    boostedRsrpDbm,
    netGainDb: boostedRsrpDbm - baselineRsrpDbm,
    directBlocked: true,
    baselineBars: rsrpToSignalBars(baselineRsrpDbm),
    boostedBars: rsrpToSignalBars(boostedRsrpDbm),
    speedMultiplier: Math.max(1, Math.pow(2, Math.max(0, boostedRsrpDbm - baselineRsrpDbm) / 6)),
    fabryPerot: buildFabryPerotDiagnostics(config, reflectionAmp),
    sar: {
      concreteLossDb: atten.concreteLossDb,
      rebarLossDb: atten.rebarLossDb,
      totalOneWayRubbleLossDb: atten.totalOneWayLossDb,
      breathingSnrDb,
      heartbeatSnrDb,
      maxDetectionDepthM,
      detectedStatus,
      vitalWaveform,
    },
    heatmap: {
      nx,
      nz,
      minX,
      maxX,
      minZ,
      maxZ,
      yPlane: config.rubbleDepthM + 0.03,
      valuesDbm,
      minDbm,
      maxDbm,
    },
    rays,
    polarPattern,
    facetsPreview: facets,
    computeTimeMs,
  };
}

function generateRayVisualization(
  config: SimulationConfig,
  reflectionSampleCount: number,
): RayPath[] {
  const isDesktop = config.mode === 'desktop';
  const rayStartDist = isDesktop ? 0.55 : 3.2;
  const defaultRayLen = isDesktop ? 0.5 : 3.2;
  const hitRadius = isDesktop ? 0.055 : 0.32;

  const facets = generateFacets(config, reflectionSampleCount, reflectionSampleCount);
  const { kIn, toSource } = getIncomingWaveVectors(
    config.sourceAzimuthDeg,
    config.sourceElevationDeg,
  );
  const centerY = getSurfaceCenterY(config);
  const target: Vec3 = { x: config.targetX, y: config.targetY, z: config.targetZ };

  const steerAz = config.risSteerAzimuthDeg * DEG2RAD;
  const steerEl = config.risSteerElevationDeg * DEG2RAD;
  const manualSteerDir: Vec3 = {
    x: Math.sin(steerAz) * Math.cos(steerEl),
    y: Math.sin(steerEl),
    z: Math.cos(steerAz) * Math.cos(steerEl),
  };

  const rays: RayPath[] = [];
  const step = Math.max(1, Math.floor(facets.length / 18));

  for (let i = 0; i < facets.length; i += step) {
    const f = facets[i];
    if (dot(f.normal, toSource) <= 0.05) continue;

    let outDir: Vec3;
    if (config.surfaceType === 'metasurface') {
      if (config.risAutoLock) {
        outDir = normalize({
          x: target.x - f.pos.x,
          y: target.y - f.pos.y,
          z: target.z - f.pos.z,
        });
      } else {
        outDir = manualSteerDir;
      }
    } else {
      const kn = dot(kIn, f.normal);
      outDir = normalize({
        x: kIn.x - 2 * kn * f.normal.x,
        y: kIn.y - 2 * kn * f.normal.y,
        z: kIn.z - 2 * kn * f.normal.z,
      });
    }

    const toTarget = {
      x: target.x - f.pos.x,
      y: target.y - f.pos.y,
      z: target.z - f.pos.z,
    };
    const proj = Math.max(0.05, dot(toTarget, outDir));
    const closest: Vec3 = {
      x: f.pos.x + outDir.x * proj,
      y: f.pos.y + outDir.y * proj,
      z: f.pos.z + outDir.z * proj,
    };
    const missDist = Math.hypot(
      closest.x - target.x,
      closest.y - target.y,
      closest.z - target.z,
    );
    const hitsNearTarget = missDist <= hitRadius;

    const rayLen = hitsNearTarget
      ? Math.max(proj + (isDesktop ? 0.04 : 0.25), defaultRayLen * 0.5)
      : Math.max(defaultRayLen, Math.hypot(target.x, target.y - centerY, target.z) * 1.15);

    const endPoint: Vec3 = {
      x: f.pos.x + outDir.x * rayLen,
      y: f.pos.y + outDir.y * rayLen,
      z: f.pos.z + outDir.z * rayLen,
    };

    const occluded =
      rayFromPointToSourceHitsWall(f.pos, toSource, config) ||
      segmentHitsWall(f.pos, endPoint, config);

    rays.push({
      hitPoint: f.pos,
      sourcePoint: {
        x: f.pos.x + toSource.x * rayStartDist,
        y: f.pos.y + toSource.y * rayStartDist,
        z: f.pos.z + toSource.z * rayStartDist,
      },
      endPoint,
      hitsNearTarget,
      occluded,
    });
  }

  return rays;
}

/**
 * Runs full 3D Physical Optics (or Rubble SAR) simulation.
 */
export function runSimulation(config: SimulationConfig): SimulationResult {
  const t0 = performance.now();
  const lambdaM = C0 / (config.frequencyMHz * 1e6);
  const reflectionAmplitude = computeReflectionAmplitude(
    config.material,
    config.frequencyMHz,
    config.surfaceRoughnessMm,
  );

  if (config.mode === 'rubble') {
    return runRubbleSarSimulation(config, lambdaM, reflectionAmplitude, t0);
  }

  const reflectionEfficiencyPct = reflectionAmplitude * reflectionAmplitude * 100;
  const surfaceCenterY = getSurfaceCenterY(config);
  const { kIn, toSource } = getIncomingWaveVectors(
    config.sourceAzimuthDeg,
    config.sourceElevationDeg,
  );

  const targetFacets = generateFacets(config);
  const targetPos: Vec3 = { x: config.targetX, y: config.targetY, z: config.targetZ };
  const targetEval = evaluateFieldAtPoint(
    targetPos,
    targetFacets,
    config,
    reflectionAmplitude,
    lambdaM,
    kIn,
    toSource,
  );

  const apertureSqM =
    config.surfaceType === 'parabolic'
      ? Math.PI * (config.width * 0.5) * (config.height * 0.5)
      : config.width * config.height;
  const electricalAperture = apertureSqM / (lambdaM * lambdaM);

  const heatmapFacets = generateFacets(
    config,
    config.surfaceType === 'metasurface' ? Math.min(12, config.risCols) : 11,
    config.surfaceType === 'metasurface' ? Math.min(12, config.risRows) : 11,
  );
  const isDesktop = config.mode === 'desktop';
  const spanX = isDesktop ? 0.7 : 4.2;
  const minZ = isDesktop ? -0.1 : -0.4;
  const maxZ = isDesktop ? 0.65 : 3.8;
  const nx = 42;
  const nz = 42;
  const valuesDbm = new Float32Array(nx * nz);
  let minDbm = Infinity;
  let maxDbm = -Infinity;

  for (let iz = 0; iz < nz; iz++) {
    const z = minZ + (iz / (nz - 1)) * (maxZ - minZ);
    for (let ix = 0; ix < nx; ix++) {
      const x = -spanX * 0.5 + (ix / (nx - 1)) * spanX;
      const ev = evaluateFieldAtPoint(
        { x, y: config.targetY, z },
        heatmapFacets,
        config,
        reflectionAmplitude,
        lambdaM,
        kIn,
        toSource,
      );
      valuesDbm[iz * nx + ix] = ev.boostedRsrpDbm;
      if (ev.boostedRsrpDbm < minDbm) minDbm = ev.boostedRsrpDbm;
      if (ev.boostedRsrpDbm > maxDbm) maxDbm = ev.boostedRsrpDbm;
    }
  }

  const heatmap: HeatmapData = {
    nx,
    nz,
    minX: -spanX * 0.5,
    maxX: spanX * 0.5,
    minZ,
    maxZ,
    yPlane: config.targetY,
    valuesDbm,
    minDbm,
    maxDbm,
  };

  const rxDist = Math.max(
    isDesktop ? 0.14 : 0.8,
    Math.hypot(config.targetX, config.targetZ),
  );
  const polarPattern: PolarPoint[] = [];
  for (let angleDeg = -90; angleDeg <= 90; angleDeg += 5) {
    const rad = angleDeg * DEG2RAD;
    const p: Vec3 = {
      x: rxDist * Math.sin(rad),
      y: config.targetY,
      z: rxDist * Math.cos(rad),
    };
    const ev = evaluateFieldAtPoint(
      p,
      heatmapFacets,
      config,
      reflectionAmplitude,
      lambdaM,
      kIn,
      toSource,
    );
    polarPattern.push({
      angleDeg,
      gainDb: ev.boostedRsrpDbm - config.ambientRsrpDbm,
      rsrpDbm: ev.boostedRsrpDbm,
    });
  }

  const rays = generateRayVisualization(config, 5);
  const computeTimeMs = Math.round((performance.now() - t0) * 10) / 10;

  return {
    wavelengthM: lambdaM,
    reflectionAmplitude,
    reflectionEfficiencyPct,
    apertureSqM,
    electricalAperture,
    surfaceCenterY,
    unoccludedAmbientDbm: config.ambientRsrpDbm,
    baselineRsrpDbm: targetEval.baselineRsrpDbm,
    boostedRsrpDbm: targetEval.boostedRsrpDbm,
    netGainDb: targetEval.netGainDb,
    directBlocked: targetEval.directBlocked,
    baselineBars: rsrpToSignalBars(targetEval.baselineRsrpDbm),
    boostedBars: rsrpToSignalBars(targetEval.boostedRsrpDbm),
    speedMultiplier: estimateSpeedMultiplier(
      targetEval.baselineRsrpDbm,
      targetEval.boostedRsrpDbm,
    ),
    fabryPerot: buildFabryPerotDiagnostics(config, reflectionAmplitude),
    heatmap,
    rays,
    polarPattern,
    facetsPreview: targetFacets,
    computeTimeMs,
  };
}

/**
 * Sweeps frequency to evaluate wideband performance (400–3500 MHz in rubble SAR, 700–4000 MHz otherwise).
 */
export function runFrequencySweep(config: SimulationConfig): FrequencySweepPoint[] {
  const points: FrequencySweepPoint[] = [];
  const startFreq = config.mode === 'rubble' ? 400 : 700;
  const endFreq = config.mode === 'rubble' ? 3500 : 4000;

  if (config.mode === 'rubble') {
    const survivorPos: Vec3 = { x: config.targetX, y: 0.25, z: config.targetZ };
    const surfaceCenterY = getSurfaceCenterY(config);
    const verticalDrop = Math.max(0.3, surfaceCenterY - survivorPos.y);
    const horizOffset = Math.hypot(survivorPos.x, survivorPos.z);
    const slantFactor = Math.hypot(verticalDrop, horizOffset) / verticalDrop;
    const effectiveRubbleDistM = Math.max(0.35, (config.rubbleDepthM - 0.15) * slantFactor);
    const airDistM = Math.max(
      0.5,
      Math.hypot(survivorPos.x, surfaceCenterY - survivorPos.y, survivorPos.z),
    );

    for (let freq = startFreq; freq <= endFreq; freq += 100) {
      const sweepConfig = { ...config, frequencyMHz: freq };
      const lambdaM = C0 / (freq * 1e6);
      const reflectionAmp = computeReflectionAmplitude(
        config.material,
        freq,
        config.surfaceRoughnessMm,
      );
      const facets = generateFacets(sweepConfig, 10, 10);
      const reflectorGainDb = evaluateSarDirectionalGainDb(
        survivorPos,
        facets,
        sweepConfig,
        reflectionAmp,
        lambdaM,
      );
      const atten = computeRubbleAttenuation(
        freq,
        effectiveRubbleDistM,
        config.rubbleMoisture,
        config.rebarDensity,
        config.voidFractionPct,
      );
      const fsplDb = 20 * Math.log10((4 * Math.PI * airDistM) / lambdaM);
      const rxNoiseFloorDbm = -122;

      if (config.sarSubMode === 'phone_beacon') {
        const boosted = -16 - fsplDb - atten.totalOneWayLossDb + reflectorGainDb;
        points.push({
          frequencyMHz: freq,
          gainDb: boosted - rxNoiseFloorDbm,
          boostedRsrpDbm: boosted,
        });
      } else {
        const twoWayFsplDb = 2 * fsplDb + 8;
        const modBreathDb = Math.min(
          0,
          20 * Math.log10(Math.min(1, (4 * Math.PI * 0.005) / lambdaM)),
        );
        const clutterSupp = Math.max(0, reflectorGainDb * 0.45);
        const effNoise = rxNoiseFloorDbm + 14 - clutterSupp;
        const boosted =
          config.radarTxPowerDbm -
          twoWayFsplDb -
          2 * atten.totalOneWayLossDb +
          modBreathDb +
          2 * reflectorGainDb;
        points.push({
          frequencyMHz: freq,
          gainDb: boosted - effNoise,
          boostedRsrpDbm: boosted,
        });
      }
    }
    return points;
  }

  const { kIn, toSource } = getIncomingWaveVectors(
    config.sourceAzimuthDeg,
    config.sourceElevationDeg,
  );
  const targetPos: Vec3 = { x: config.targetX, y: config.targetY, z: config.targetZ };

  for (let freq = startFreq; freq <= endFreq; freq += 100) {
    const sweepConfig = { ...config, frequencyMHz: freq };
    const lambdaM = C0 / (freq * 1e6);
    const reflectionAmp = computeReflectionAmplitude(
      config.material,
      freq,
      config.surfaceRoughnessMm,
    );
    const facets = generateFacets(sweepConfig, 12, 12);
    const ev = evaluateFieldAtPoint(
      targetPos,
      facets,
      sweepConfig,
      reflectionAmp,
      lambdaM,
      kIn,
      toSource,
    );
    points.push({
      frequencyMHz: freq,
      gainDb: ev.netGainDb,
      boostedRsrpDbm: ev.boostedRsrpDbm,
    });
  }

  return points;
}

/**
 * Optimizes reflector orientation, focal length, RIS phase lock, and Fabry-Pérot cavity thickness.
 */
export function optimizeReflector(config: SimulationConfig): SimulationConfig {
  const lambdaM = C0 / (config.frequencyMHz * 1e6);
  const reflectionAmp = computeReflectionAmplitude(
    config.material,
    config.frequencyMHz,
    config.surfaceRoughnessMm,
  );

  let working = { ...config };

  // Tune Fabry-Pérot cavity thickness to resonant half-wavelength inside dielectric
  if (working.surfaceType === 'fabry_perot') {
    const nEff = Math.sqrt(DIELECTRICS[working.fpDielectric].epsilonR);
    let idealMm = (lambdaM / (2 * nEff)) * 1000;
    while (idealMm < 6) idealMm += (lambdaM / (2 * nEff)) * 1000;
    working.fpCavityMm = Number(Math.max(5, Math.min(140, idealMm)).toFixed(1));
  }

  if (working.mode === 'rubble') {
    const survivorPos: Vec3 = { x: working.targetX, y: 0.25, z: working.targetZ };
    const centerY = getSurfaceCenterY(working);
    const evalSar = (cand: SimulationConfig) => {
      const facets = generateFacets(cand, 12, 12);
      return evaluateSarDirectionalGainDb(
        survivorPos,
        facets,
        cand,
        reflectionAmp,
        lambdaM,
      );
    };

    if (working.surfaceType === 'metasurface') {
      working.risAutoLock = true;
      return working;
    }

    // Analytical tilt toward buried survivor from straight down
    const dy = centerY - survivorPos.y;
    const dx = survivorPos.x;
    const dz = survivorPos.z;
    const horiz = Math.hypot(dx, dz);
    const tiltDeg = Math.atan2(horiz, Math.max(0.2, dy)) / DEG2RAD;
    const azDeg = horiz > 0.02 ? Math.atan2(dx, dz) / DEG2RAD : 0;

    let best = { ...working };
    let bestScore = evalSar(best);

    const testAndKeep = (cand: SimulationConfig) => {
      const s = evalSar(cand);
      if (s > bestScore) {
        best = cand;
        bestScore = s;
      }
    };

    testAndKeep({
      ...best,
      yawDeg: Math.max(-65, Math.min(65, Math.round(azDeg))),
      pitchDeg: Math.max(-35, Math.min(35, Math.round(-tiltDeg))),
    });

    for (const step of [12, 4, 1]) {
      for (let dyaw = -2; dyaw <= 2; dyaw++) {
        for (let dp = -2; dp <= 2; dp++) {
          const yawDeg = Math.max(-65, Math.min(65, best.yawDeg + dyaw * step));
          const pitchDeg = Math.max(-35, Math.min(35, best.pitchDeg + dp * step));
          testAndKeep({ ...best, yawDeg, pitchDeg });
        }
      }
    }

    if (best.surfaceType === 'parabolic' || best.surfaceType === 'cylindrical') {
      for (let f = 0.25; f <= 2.4; f += 0.15) {
        testAndKeep({ ...best, focalLength: Number(f.toFixed(2)) });
      }
    }

    return best;
  }

  const { kIn, toSource } = getIncomingWaveVectors(
    working.sourceAzimuthDeg,
    working.sourceElevationDeg,
  );
  const centerY = getSurfaceCenterY(working);
  const targetPos: Vec3 = { x: working.targetX, y: working.targetY, z: working.targetZ };

  const evalCfg = (candidate: SimulationConfig): number => {
    const facets = generateFacets(candidate, 12, 12);
    return evaluateFieldAtPoint(
      targetPos,
      facets,
      candidate,
      reflectionAmp,
      lambdaM,
      kIn,
      toSource,
    ).boostedRsrpDbm;
  };

  if (working.surfaceType === 'metasurface') {
    const optimized: SimulationConfig = { ...working, risAutoLock: true };
    const baseScore = evalCfg(optimized);
    const toTarget = normalize({
      x: targetPos.x,
      y: targetPos.y - centerY,
      z: targetPos.z,
    });
    const bisector = normalize({
      x: toSource.x + toTarget.x,
      y: toSource.y + toTarget.y,
      z: toSource.z + toTarget.z,
    });
    const bisectorYaw = Math.atan2(bisector.x, bisector.z) / DEG2RAD;
    const clampedYaw = Math.max(-55, Math.min(55, Math.round(bisectorYaw)));
    const tilted = { ...optimized, yawDeg: clampedYaw };
    return evalCfg(tilted) > baseScore + 0.4 ? tilted : optimized;
  }

  const toTarget = normalize({
    x: targetPos.x,
    y: targetPos.y - centerY,
    z: targetPos.z,
  });
  const bisector = normalize({
    x: toSource.x + toTarget.x,
    y: toSource.y + toTarget.y,
    z: toSource.z + toTarget.z,
  });
  const idealYaw = Math.max(-65, Math.min(65, Math.atan2(bisector.x, bisector.z) / DEG2RAD));
  const idealPitch = Math.max(
    -35,
    Math.min(35, -Math.asin(Math.max(-0.9, Math.min(0.9, bisector.y))) / DEG2RAD),
  );

  let best = { ...working };
  let bestScore = evalCfg(best);

  const testAndKeep = (cand: SimulationConfig) => {
    const s = evalCfg(cand);
    if (s > bestScore) {
      best = cand;
      bestScore = s;
    }
  };

  testAndKeep({
    ...best,
    yawDeg: Math.round(idealYaw),
    pitchDeg: Math.round(idealPitch),
  });

  for (const step of [12, 4, 1]) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dp = -2; dp <= 2; dp++) {
        const yawDeg = Math.max(-65, Math.min(65, best.yawDeg + dy * step));
        const pitchDeg = Math.max(-35, Math.min(35, best.pitchDeg + dp * step));
        testAndKeep({ ...best, yawDeg, pitchDeg });
      }
    }
  }

  if (best.surfaceType === 'parabolic' || best.surfaceType === 'cylindrical') {
    const rxDist = Math.hypot(targetPos.x, targetPos.y - centerY, targetPos.z);
    const minF = best.mode === 'desktop' ? 0.08 : 0.4;
    const maxF = best.mode === 'desktop' ? 0.6 : 4.0;
    const seedF = Math.max(minF, Math.min(maxF, rxDist));
    testAndKeep({ ...best, focalLength: Number(seedF.toFixed(2)) });

    for (let i = 0; i <= 16; i++) {
      const f = minF + (i / 16) * (maxF - minF);
      testAndKeep({ ...best, focalLength: Number(f.toFixed(2)) });
    }
  }

  return best;
}
