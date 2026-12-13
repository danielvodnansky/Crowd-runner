/**
 * Unit test: per-bullet gate panel ownership.
 * Keep algorithm in sync with src/game/GateHits.ts
 */
const LANE_WIDTH = 10;

const GATE_GAP = 0.3;
/** Screen-left = world +X (camera looks +Z). */
function gateSideForX(x, laneWidth = LANE_WIDTH) {
  const half = laneWidth / 2;
  if (x < -half || x > half) return null;
  const g = GATE_GAP / 2;
  if (x >= g) return 'left';
  if (x <= -g) return 'right';
  return x >= 0 ? 'left' : 'right';
}

function crossedGatePlane(prevZ, currZ, gateZ) {
  if (prevZ === currZ) return false;
  if (prevZ < gateZ && currZ >= gateZ) return true;
  if (prevZ > gateZ && currZ <= gateZ) return true;
  return false;
}

function xAtGateCrossing(prevX, prevZ, currX, currZ, gateZ) {
  const dz = currZ - prevZ;
  if (Math.abs(dz) < 1e-8) return currX;
  const t = (gateZ - prevZ) / dz;
  return prevX + (currX - prevX) * t;
}

function resolveBulletGateHit(bullet, gateZ, laneWidth = LANE_WIDTH) {
  if (!crossedGatePlane(bullet.prevZ, bullet.z, gateZ)) return null;
  const x = xAtGateCrossing(bullet.prevX, bullet.prevZ, bullet.x, bullet.z, gateZ);
  const side = gateSideForX(x, laneWidth);
  if (!side) return null;
  return { side, x };
}

function simulateGateHits(xs, gateZ, z0, z1) {
  let left = 0;
  let right = 0;
  let missed = 0;
  for (const x of xs) {
    const hit = resolveBulletGateHit({ prevX: x, prevZ: z0, x, z: z1 }, gateZ);
    if (!hit) missed++;
    else if (hit.side === 'left') left++;
    else right++;
  }
  return { left, right, missed };
}

function assertEq(name, a, b) {
  if (a !== b) {
    console.error(`FAIL ${name}: expected ${b}, got ${a}`);
    process.exitCode = 1;
    return false;
  }
  console.log(`PASS ${name}`);
  return true;
}

const gateZ = 20;
const z0 = 18;
const z1 = 22;

// Screen-left bullets are +X; screen-right are -X
const leftXs = Array.from({ length: 10 }, (_, i) => 0.2 + i * 0.3);
const rightXs = Array.from({ length: 10 }, (_, i) => -4 + i * 0.3);
const r1 = simulateGateHits([...leftXs, ...rightXs], gateZ, z0, z1);
assertEq('10 screen-left (+X) → left', r1.left, 10);
assertEq('10 screen-right (-X) → right', r1.right, 10);
assertEq('no misses in-lane', r1.missed, 0);

// Boundary: x=0 is left (deterministic)
const r2 = simulateGateHits([0], gateZ, z0, z1);
assertEq('x=0 → left', r2.left, 1);
assertEq('x=0 not right', r2.right, 0);

// Negative just below 0 → right
const r3 = simulateGateHits([-0.001], gateZ, z0, z1);
assertEq('x=-0.001 → right', r3.right, 1);

// Out of lane miss
const r4 = simulateGateHits([-6, 6], gateZ, z0, z1);
assertEq('out of lane missed', r4.missed, 2);

// Tunneling: large step still hits
const r5 = resolveBulletGateHit({ prevX: 2.5, prevZ: 10, x: 2.5, z: 40 }, gateZ);
assertEq('swept tunnel screen-left', r5 && r5.side, 'left');

const r6 = resolveBulletGateHit({ prevX: -2, prevZ: 10, x: -2, z: 40 }, gateZ);
assertEq('swept tunnel screen-right', r6 && r6.side, 'right');

// No crossing → no hit
const r7 = resolveBulletGateHit({ prevX: -1, prevZ: 21, x: -1, z: 25 }, gateZ);
assertEq('already past → no hit', r7, null);

if (process.exitCode) {
  console.error('\nGate hit tests FAILED');
  process.exit(1);
}
console.log('\nAll gate-hit tests PASS.');
