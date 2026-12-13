import { MAX_VISIBLE_UNITS } from './config';

/** Stable pseudo-random in [0,1) from integer seed. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Irregular crowd slot — not a rigid ring.
 * Base scatter is deterministic; optional `time` adds soft per-unit wander
 * so the pack looks like a houf, not a formation drill.
 */
export function formationSlot(
  index: number,
  count: number,
  cx: number,
  cz: number,
  radius: number,
  time = 0,
): { x: number; z: number; phase: number } {
  const n = Math.max(1, count);
  const i = ((index % n) + n) % n;
  const golden = i * 2.399963229728653; // golden angle
  const ring = Math.sqrt((i + 0.5) / n);
  const rad = radius * (0.35 + ring * 0.95);
  // Large static jitter so slots aren't evenly spaced
  const jx = (hash01(i * 3.1) - 0.5) * radius * 0.55;
  const jz = (hash01(i * 5.7 + 1) - 0.5) * radius * 0.7;
  // Soft independent wander (houf / flock)
  const phase = hash01(i * 9.13);
  const wx = Math.sin(time * (1.1 + phase * 1.7) + i * 0.73) * radius * 0.12;
  const wz = Math.cos(time * (0.9 + phase * 1.3) + i * 1.11) * radius * 0.18;
  return {
    x: cx + Math.cos(golden) * rad + jx + wx,
    z: cz + Math.sin(golden) * rad * 0.72 + jz + wz,
    phase,
  };
}

export function visibleCount(unitCount: number): number {
  return Math.min(MAX_VISIBLE_UNITS, Math.max(1, unitCount));
}
