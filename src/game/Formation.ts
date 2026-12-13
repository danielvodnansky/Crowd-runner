import { MAX_VISIBLE_UNITS } from './config';

/** Stable pseudo-random in [0,1) from integer seed. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Tight irregular houf — clustered enough to fit through a gate,
 * with small independent wander so it isn't a drill formation.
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
  const rad = radius * (0.18 + ring * 0.82);
  const jx = (hash01(i * 3.1) - 0.5) * radius * 0.22;
  const jz = (hash01(i * 5.7 + 1) - 0.5) * radius * 0.28;
  const phase = hash01(i * 9.13);
  const wx = Math.sin(time * (1.1 + phase * 1.7) + i * 0.73) * radius * 0.05;
  const wz = Math.cos(time * (0.9 + phase * 1.3) + i * 1.11) * radius * 0.07;
  return {
    x: cx + Math.cos(golden) * rad + jx + wx,
    z: cz + Math.sin(golden) * rad * 0.55 + jz + wz,
    phase,
  };
}

export function visibleCount(unitCount: number): number {
  return Math.min(MAX_VISIBLE_UNITS, Math.max(1, unitCount));
}
