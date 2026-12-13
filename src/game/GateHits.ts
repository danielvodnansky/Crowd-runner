import { LANE_WIDTH } from './config';

/** Center gap between paired gate panels (world units). */
export const GATE_GAP = 0.3;

export type GateSideName = 'left' | 'right';

/**
 * Which panel a bullet at world-x hits (screen-space semantics).
 * Camera looks along +Z, so world +X is SCREEN LEFT and world -X is SCREEN RIGHT.
 * "left" gate = screen-left = +X; "right" gate = screen-right = -X.
 */
export function gateSideForX(x: number, laneWidth = LANE_WIDTH): GateSideName | null {
  const half = laneWidth / 2;
  if (x < -half || x > half) return null;
  const g = GATE_GAP / 2;
  // +X → left (screen left), -X → right (screen right)
  if (x >= g) return 'left';
  if (x <= -g) return 'right';
  return x >= 0 ? 'left' : 'right';
}

/**
 * Swept crossing of a gate plane: did the bullet pass z=gateZ this step?
 * Uses [prevZ, currZ] inclusive of curr to avoid tunneling.
 */
export function crossedGatePlane(prevZ: number, currZ: number, gateZ: number): boolean {
  if (prevZ === currZ) return false;
  if (prevZ < gateZ && currZ >= gateZ) return true;
  if (prevZ > gateZ && currZ <= gateZ) return true; // rare reverse
  return false;
}

/** Interpolate x at the moment the bullet crosses gateZ. */
export function xAtGateCrossing(
  prevX: number,
  prevZ: number,
  currX: number,
  currZ: number,
  gateZ: number,
): number {
  const dz = currZ - prevZ;
  if (Math.abs(dz) < 1e-8) return currX;
  const t = (gateZ - prevZ) / dz;
  return prevX + (currX - prevX) * t;
}

export interface BulletSample {
  prevX: number;
  prevZ: number;
  x: number;
  z: number;
}

export interface GateHitResult {
  side: GateSideName;
  x: number;
}

/**
 * Resolve one bullet against one gate plane.
 * Returns which side was hit, or null if no hit.
 */
export function resolveBulletGateHit(
  bullet: BulletSample,
  gateZ: number,
  laneWidth = LANE_WIDTH,
): GateHitResult | null {
  if (!crossedGatePlane(bullet.prevZ, bullet.z, gateZ)) return null;
  const x = xAtGateCrossing(bullet.prevX, bullet.prevZ, bullet.x, bullet.z, gateZ);
  const side = gateSideForX(x, laneWidth);
  if (!side) return null;
  return { side, x };
}

/**
 * Batch helper for tests: fire N bullets at known x positions toward a gate.
 * Each bullet travels from z0 to z1 crossing gateZ.
 */
export function simulateGateHits(
  xs: number[],
  gateZ: number,
  z0: number,
  z1: number,
  laneWidth = LANE_WIDTH,
): { left: number; right: number; missed: number } {
  let left = 0;
  let right = 0;
  let missed = 0;
  for (const x of xs) {
    const hit = resolveBulletGateHit(
      { prevX: x, prevZ: z0, x, z: z1 },
      gateZ,
      laneWidth,
    );
    if (!hit) missed++;
    else if (hit.side === 'left') left++;
    else right++;
  }
  return { left, right, missed };
}
