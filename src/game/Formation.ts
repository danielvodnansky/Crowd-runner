import { MAX_VISIBLE_UNITS } from './config';

/** Deterministic formation slot for soldier/zombie index. */
export function formationSlot(
  index: number,
  count: number,
  cx: number,
  cz: number,
  radius: number,
): { x: number; z: number; phase: number } {
  const n = Math.max(1, count);
  const i = ((index % n) + n) % n;
  const a = (i / n) * Math.PI * 2 + 0.31;
  const rad = radius * Math.sqrt((i + 0.35) / n);
  const jitter = ((i * 17) % 10) * 0.01 - 0.05;
  return {
    x: cx + Math.cos(a) * rad + jitter,
    z: cz + Math.sin(a) * rad * 0.55 + jitter * 0.5,
    phase: (i * 0.37) % 1,
  };
}

export function visibleCount(unitCount: number): number {
  return Math.min(MAX_VISIBLE_UNITS, Math.max(1, unitCount));
}
