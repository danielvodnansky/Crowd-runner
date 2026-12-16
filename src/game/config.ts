/** Tunable gameplay constants — single source of truth. */

/** Relative-drag: 1.0 ≈ 65% screen width → full track L↔R. */
export const STEERING_SENSITIVITY_DEFAULT = 1.0;
export const STEERING_SENSITIVITY_MIN = 0.7;
export const STEERING_SENSITIVITY_MAX = 1.45;
export const SWIPE_FOR_FULL_TRACK = 0.65;

export const LANE_WIDTH = 10;
/** Render budget only — gameplay army size is uncapped; formation draws up to this many. */
export const MAX_VISIBLE_UNITS = 100;
export const MIN_UNITS = 1;

/** World movement scale. 0.9 = about 10% slower travel; weapon fire rate is unchanged. */
export const MOVE_SPEED_SCALE = 0.9;

/** Bosses only take math-DPS inside this forward range (must close in). */
export const BOSS_ENGAGE_RANGE = 20;
/** Fraction of army DPS that applies to bosses — keeps fights multi-hit. */
export const BOSS_DAMAGE_FACTOR = 0.36;

export const STORAGE_KEYS = {
  progress: 'crowdRunner.progress.v4',
  sensitivity: 'crowdRunner.sensitivity.v4',
} as const;

/** Tight houf — pack width stays inside one gate panel (~4.6). */
export function formationRadius(unitCount: number, laneWidth = LANE_WIDTH): number {
  const n = Math.min(Math.max(1, unitCount), MAX_VISIBLE_UNITS);
  const raw = 0.38 + Math.sqrt(n) * 0.085;
  return Math.min(raw, Math.min(1.72, laneWidth * 0.16));
}

/**
 * Partial footprint kill for static hazards / boss chips.
 * Frontal wall-style hits may wipe; side contact removes a slice.
 */
export function footprintKills(
  crowd: number,
  packRadius: number,
  hazardHalfWidth: number,
  frontal: boolean,
): number {
  if (frontal) return crowd;
  const packWidth = Math.max(0.8, packRadius * 2);
  const footprint = hazardHalfWidth * 2;
  const frac = Math.min(0.55, Math.max(0.1, footprint / packWidth));
  const kills = Math.max(1, Math.ceil(crowd * frac));
  return Math.min(kills, Math.max(1, Math.floor(crowd * 0.45)), crowd);
}

/** Melee exchange: both sides lose units proportional to strength until one falls. */
export function meleeExchange(
  playerUnits: number,
  playerWeaponMul: number,
  hordeUnits: number,
  hpPerUnit: number,
): { playerLeft: number; hordeLeft: number } {
  const pStr = playerUnits * Math.max(0.6, playerWeaponMul);
  const hStr = hordeUnits * Math.max(1, hpPerUnit / 10);
  if (pStr >= hStr) {
    const playerLoss = Math.max(1, Math.ceil(hStr / Math.max(0.6, playerWeaponMul)));
    return { playerLeft: Math.max(MIN_UNITS, playerUnits - playerLoss), hordeLeft: 0 };
  }
  const hordeLoss = Math.max(1, Math.ceil(pStr / Math.max(1, hpPerUnit / 10)));
  return { playerLeft: 0, hordeLeft: Math.max(0, hordeUnits - hordeLoss) };
}
