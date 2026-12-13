import {
  STEERING_SENSITIVITY_DEFAULT,
  STEERING_SENSITIVITY_MIN,
  STEERING_SENSITIVITY_MAX,
  STORAGE_KEYS,
} from './config';

import { LEVELS } from './levels.config';

export interface ProgressData {
  unlocked: number; // highest unlocked level id (1-based)
  best: Record<number, number>; // levelId -> best remaining units
}

export function loadProgress(): ProgressData {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.progress);
    if (raw) {
      const p = JSON.parse(raw) as ProgressData;
      if (p && typeof p.unlocked === 'number') return p;
    }
  } catch {
    /* ignore */
  }
  return { unlocked: 1, best: {} };
}

export function saveProgress(p: ProgressData) {
  localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify(p));
}

export function markWin(levelId: number, unitsLeft: number) {
  const p = loadProgress();
  p.unlocked = Math.max(p.unlocked, Math.min(LEVELS.length, levelId + 1));
  p.best[levelId] = Math.max(p.best[levelId] ?? 0, unitsLeft);
  saveProgress(p);
  return p;
}

export function loadSensitivity(): number {
  const raw = localStorage.getItem(STORAGE_KEYS.sensitivity);
  if (raw == null || raw === '') return STEERING_SENSITIVITY_DEFAULT;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < STEERING_SENSITIVITY_MIN || v > STEERING_SENSITIVITY_MAX) {
    return STEERING_SENSITIVITY_DEFAULT;
  }
  return v;
}

export function saveSensitivity(v: number) {
  localStorage.setItem(STORAGE_KEYS.sensitivity, String(v));
}
