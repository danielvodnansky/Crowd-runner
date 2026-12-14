import { MAX_VISIBLE_UNITS } from './config';

/** Stable pseudo-random in [0,1) from integer seed. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Tight irregular houf — clustered enough to fit through a gate,
 * with independent micro-wander so it reads as a living crowd.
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
  const golden = i * 2.399963229728653;
  const ring = Math.sqrt((i + 0.18) / n);
  const rad = radius * (0.16 + ring * 0.84);
  const jx = (hash01(i * 3.1) - 0.5) * radius * 0.34;
  const jz = (hash01(i * 5.7 + 1) - 0.5) * radius * 0.4;
  const phase = hash01(i * 9.13);
  // Slight per-soldier drift — not a drill cadence
  const wx =
    Math.sin(time * (1.35 + phase * 2.1) + i * 0.73) * radius * 0.09 +
    Math.sin(time * (2.4 + phase * 1.2) + i * 1.91) * radius * 0.035;
  const wz =
    Math.cos(time * (1.05 + phase * 1.8) + i * 1.11) * radius * 0.11 +
    Math.cos(time * (2.1 + phase * 0.9) + i * 0.47) * radius * 0.04;
  return {
    x: cx + Math.cos(golden) * rad + jx + wx,
    z: cz + Math.sin(golden) * rad * 0.58 + jz + wz,
    phase,
  };
}

export function visibleCount(unitCount: number): number {
  return Math.min(MAX_VISIBLE_UNITS, Math.max(1, unitCount));
}
