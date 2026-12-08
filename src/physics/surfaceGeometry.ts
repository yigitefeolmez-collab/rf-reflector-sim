import * as THREE from 'three';
import { Facet, PhaseQuantization, SimulationConfig, SurfaceType, Vec3 } from '../types/simulation';

const DEG2RAD = Math.PI / 180;
const C0 = 299792458;

export function getSurfaceCenterY(
  config: Pick<SimulationConfig, 'mode' | 'height' | 'rubbleDepthM'>,
): number {
  if (config.mode === 'rubble') {
    return config.rubbleDepthM + 0.58;
  }
  return config.mode === 'desktop'
    ? Math.max(0.14, config.height * 0.55)
    : Math.max(0.9, config.height * 0.55);
}

/**
 * Computes unit propagation vector k_in (pointing from source toward reflector)
 * and unit vector toSource = -k_in.
 */
export function getIncomingWaveVectors(
  sourceAzimuthDeg: number,
  sourceElevationDeg: number,
): { kIn: Vec3; toSource: Vec3 } {
  const az = sourceAzimuthDeg * DEG2RAD;
  const el = sourceElevationDeg * DEG2RAD;
  const cosEl = Math.cos(el);
  const toSource: Vec3 = {
    x: Math.sin(az) * cosEl,
    y: Math.sin(el),
    z: Math.cos(az) * cosEl,
  };
  return {
    toSource,
    kIn: { x: -toSource.x, y: -toSource.y, z: -toSource.z },
  };
}

export function quantizePhase(phiRad: number, mode: PhaseQuantization): number {
  const wrapped = ((phiRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  if (mode === 'continuous') return wrapped;
  const bits = mode === '3bit' ? 3 : mode === '2bit' ? 2 : 1;
  const levels = 1 << bits;
  const step = (2 * Math.PI) / levels;
  return (Math.round(wrapped / step) % levels) * step;
}

/**
 * Local surface depth z(u, v) and local unit normal n(u, v) facing +Z.
 */
export function surfaceHeightAndNormal(
  type: SurfaceType,
  u: number,
  v: number,
  focalLength: number,
  cornerAngleDeg: number,
): { z: number; normal: Vec3 } {
  const safeF = Math.max(0.05, focalLength);

  switch (type) {
    case 'flat':
    case 'metasurface':
    case 'fabry_perot':
      return { z: 0, normal: { x: 0, y: 0, z: 1 } };

    case 'parabolic': {
      const z = (u * u + v * v) / (4 * safeF);
      const nx = -u / (2 * safeF);
      const ny = -v / (2 * safeF);
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      return { z, normal: { x: nx / len, y: ny / len, z: nz / len } };
    }

    case 'cylindrical': {
      const z = (u * u) / (4 * safeF);
      const nx = -u / (2 * safeF);
      const nz = 1;
      const len = Math.hypot(nx, nz);
      return { z, normal: { x: nx / len, y: 0, z: nz / len } };
    }

    case 'corner': {
      const clampedAngle = Math.max(40, Math.min(160, cornerAngleDeg));
      const beta = clampedAngle * 0.5 * DEG2RAD;
      const tanB = Math.max(0.1, Math.tan(beta));
      const z = Math.abs(u) / tanB;
      if (Math.abs(u) < 1e-6) {
        return { z, normal: { x: 0, y: 0, z: 1 } };
      }
      const sign = u >= 0 ? 1 : -1;
      return {
        z,
        normal: {
          x: -sign * Math.cos(beta),
          y: 0,
          z: Math.sin(beta),
        },
      };
    }
  }
}

export function rotateLocalToWorld(
  v: Vec3,
  yawDeg: number,
  pitchDeg: number,
  basePitchDeg = 0,
): Vec3 {
  const yaw = yawDeg * DEG2RAD;
  const pitch = (basePitchDeg + pitchDeg) * DEG2RAD;

  // Apply pitch around X first, then yaw around Y (YXZ order)
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y1 = v.y * cosP - v.z * sinP;
  const z1 = v.y * sinP + v.z * cosP;
  const x1 = v.x;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  return {
    x: x1 * cosY + z1 * sinY,
    y: y1,
    z: -x1 * sinY + z1 * cosY,
  };
}

/**
 * Generates discrete Huygens-Fresnel facets in world coordinates.
 */
export function generateFacets(
  config: SimulationConfig,
  nxOverride?: number,
  nyOverride?: number,
): Facet[] {
  const isRis = config.surfaceType === 'metasurface';
  const nx = nxOverride ?? (isRis ? Math.max(6, Math.min(20, config.risCols)) : 16);
  const ny = nyOverride ?? (isRis ? Math.max(6, Math.min(20, config.risRows)) : 16);

  const du = config.width / nx;
  const dv = config.height / ny;
  const centerY = getSurfaceCenterY(config);
  const basePitchDeg = config.mode === 'rubble' ? 90 : 0;
  const lambda = C0 / (config.frequencyMHz * 1e6);
  const k0 = (2 * Math.PI) / lambda;

  const { kIn } =
    config.mode === 'rubble'
      ? {
          kIn: rotateLocalToWorld(
            { x: 0, y: 0, z: -1 },
            config.yawDeg,
            config.pitchDeg,
            basePitchDeg,
          ),
        }
      : getIncomingWaveVectors(config.sourceAzimuthDeg, config.sourceElevationDeg);

  const steerAz = config.risSteerAzimuthDeg * DEG2RAD;
  const steerEl = config.risSteerElevationDeg * DEG2RAD;
  const steerDir: Vec3 = {
    x: Math.sin(steerAz) * Math.cos(steerEl),
    y: Math.sin(steerEl),
    z: Math.cos(steerAz) * Math.cos(steerEl),
  };

  const facets: Facet[] = [];

  for (let iy = 0; iy < ny; iy++) {
    const v = -config.height * 0.5 + (iy + 0.5) * dv;
    for (let ix = 0; ix < nx; ix++) {
      const u = -config.width * 0.5 + (ix + 0.5) * du;

      if (config.surfaceType === 'parabolic') {
        const rx = (2 * u) / config.width;
        const ry = (2 * v) / config.height;
        if (rx * rx + ry * ry > 1.0) continue;
      }

      const { z, normal: localNormal } = surfaceHeightAndNormal(
        config.surfaceType,
        u,
        v,
        config.focalLength,
        config.cornerAngleDeg,
      );

      const area = (du * dv) / Math.max(0.25, localNormal.z);

      const rotatedPos = rotateLocalToWorld(
        { x: u, y: v, z },
        config.yawDeg,
        config.pitchDeg,
        basePitchDeg,
      );
      const worldPos: Vec3 = {
        x: rotatedPos.x,
        y: rotatedPos.y + centerY,
        z: rotatedPos.z,
      };
      const worldNormal = rotateLocalToWorld(
        localNormal,
        config.yawDeg,
        config.pitchDeg,
        basePitchDeg,
      );

      let phaseShiftRad = 0;
      if (isRis) {
        const relX = worldPos.x;
        const relY = worldPos.y - centerY;
        const relZ = worldPos.z;
        const incPhase = k0 * (kIn.x * relX + kIn.y * relY + kIn.z * relZ);

        let outPhase: number;
        if (config.risAutoLock) {
          const ty = config.mode === 'rubble' ? 0.25 : config.targetY;
          const dx = config.targetX - worldPos.x;
          const dy = ty - worldPos.y;
          const dz = config.targetZ - worldPos.z;
          const dist = Math.hypot(dx, dy, dz);
          const centerDist = Math.hypot(config.targetX, ty - centerY, config.targetZ);
          outPhase = k0 * (dist - centerDist);
        } else {
          outPhase = -k0 * (steerDir.x * relX + steerDir.y * relY + steerDir.z * relZ);
        }

        const idealPhi = -(incPhase + outPhase);
        phaseShiftRad = quantizePhase(idealPhi, config.risQuantization);
      }

      facets.push({
        pos: worldPos,
        normal: worldNormal,
        area,
        u,
        v,
        row: iy,
        col: ix,
        phaseShiftRad,
      });
    }
  }

  return facets;
}

/**
 * Builds a watertight, manifold Three.js BufferGeometry with physical wall thickness,
 * suitable for both PBR rendering and direct binary/ASCII .STL export.
 */
export function buildPrintableSurfaceGeometry(config: SimulationConfig): THREE.BufferGeometry {
  const thickness = config.mode === 'desktop' ? 0.004 : 0.022;
  const positions: number[] = [];
  const indices: number[] = [];

  if (config.surfaceType === 'parabolic') {
    const rings = 24;
    const segs = 48;
    const rx = config.width * 0.5;
    const ry = config.height * 0.5;

    const pushVertex = (x: number, y: number, z: number) => {
      positions.push(x, y, z);
    };

    const frontCenterIdx = 0;
    const { z: zc } = surfaceHeightAndNormal(
      'parabolic',
      0,
      0,
      config.focalLength,
      config.cornerAngleDeg,
    );
    pushVertex(0, 0, zc);

    for (let r = 1; r <= rings; r++) {
      const frac = r / rings;
      for (let s = 0; s < segs; s++) {
        const theta = (s / segs) * Math.PI * 2;
        const u = rx * frac * Math.cos(theta);
        const v = ry * frac * Math.sin(theta);
        const { z } = surfaceHeightAndNormal(
          'parabolic',
          u,
          v,
          config.focalLength,
          config.cornerAngleDeg,
        );
        pushVertex(u, v, z);
      }
    }

    const backOffset = 1 + rings * segs;
    pushVertex(0, 0, zc - thickness);
    for (let r = 1; r <= rings; r++) {
      const frac = r / rings;
      for (let s = 0; s < segs; s++) {
        const theta = (s / segs) * Math.PI * 2;
        const u = rx * frac * Math.cos(theta);
        const v = ry * frac * Math.sin(theta);
        const { z } = surfaceHeightAndNormal(
          'parabolic',
          u,
          v,
          config.focalLength,
          config.cornerAngleDeg,
        );
        pushVertex(u, v, z - thickness);
      }
    }

    for (let s = 0; s < segs; s++) {
      const sNext = (s + 1) % segs;
      indices.push(frontCenterIdx, 1 + s, 1 + sNext);
    }
    for (let r = 1; r < rings; r++) {
      const rowA = 1 + (r - 1) * segs;
      const rowB = 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const sNext = (s + 1) % segs;
        const a = rowA + s;
        const b = rowA + sNext;
        const c = rowB + s;
        const d = rowB + sNext;
        indices.push(a, c, d);
        indices.push(a, d, b);
      }
    }

    for (let s = 0; s < segs; s++) {
      const sNext = (s + 1) % segs;
      indices.push(backOffset, backOffset + 1 + sNext, backOffset + 1 + s);
    }
    for (let r = 1; r < rings; r++) {
      const rowA = backOffset + 1 + (r - 1) * segs;
      const rowB = backOffset + 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const sNext = (s + 1) % segs;
        const a = rowA + s;
        const b = rowA + sNext;
        const c = rowB + s;
        const d = rowB + sNext;
        indices.push(a, d, c);
        indices.push(a, b, d);
      }
    }

    const outerFront = 1 + (rings - 1) * segs;
    const outerBack = backOffset + 1 + (rings - 1) * segs;
    for (let s = 0; s < segs; s++) {
      const sNext = (s + 1) % segs;
      const f1 = outerFront + s;
      const f2 = outerFront + sNext;
      const b1 = outerBack + s;
      const b2 = outerBack + sNext;
      indices.push(f1, b1, b2);
      indices.push(f1, b2, f2);
    }
  } else {
    const nx = config.surfaceType === 'corner' ? 32 : 28;
    const ny = 24;
    const cols = nx + 1;
    const rows = ny + 1;

    for (let iy = 0; iy < rows; iy++) {
      const v = -config.height * 0.5 + (iy / ny) * config.height;
      for (let ix = 0; ix < cols; ix++) {
        const u = -config.width * 0.5 + (ix / nx) * config.width;
        const { z } = surfaceHeightAndNormal(
          config.surfaceType,
          u,
          v,
          config.focalLength,
          config.cornerAngleDeg,
        );
        positions.push(u, v, z);
      }
    }

    const backOffset = rows * cols;
    for (let iy = 0; iy < rows; iy++) {
      const v = -config.height * 0.5 + (iy / ny) * config.height;
      for (let ix = 0; ix < cols; ix++) {
        const u = -config.width * 0.5 + (ix / nx) * config.width;
        const { z } = surfaceHeightAndNormal(
          config.surfaceType,
          u,
          v,
          config.focalLength,
          config.cornerAngleDeg,
        );
        positions.push(u, v, z - thickness);
      }
    }

    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = iy * cols + ix;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }

    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = backOffset + iy * cols + ix;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        indices.push(a, d, b);
        indices.push(a, c, d);
      }
    }

    for (let ix = 0; ix < nx; ix++) {
      const f1 = ix;
      const f2 = ix + 1;
      const b1 = backOffset + f1;
      const b2 = backOffset + f2;
      indices.push(f1, b1, b2);
      indices.push(f1, b2, f2);
    }

    for (let ix = 0; ix < nx; ix++) {
      const f1 = ny * cols + ix;
      const f2 = f1 + 1;
      const b1 = backOffset + f1;
      const b2 = backOffset + f2;
      indices.push(f1, f2, b2);
      indices.push(f1, b2, b1);
    }

    for (let iy = 0; iy < ny; iy++) {
      const f1 = iy * cols;
      const f2 = (iy + 1) * cols;
      const b1 = backOffset + f1;
      const b2 = backOffset + f2;
      indices.push(f1, f2, b2);
      indices.push(f1, b2, b1);
    }

    for (let iy = 0; iy < ny; iy++) {
      const f1 = iy * cols + nx;
      const f2 = (iy + 1) * cols + nx;
      const b1 = backOffset + f1;
      const b2 = backOffset + f2;
      indices.push(f1, b1, b2);
      indices.push(f1, b2, f2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}
