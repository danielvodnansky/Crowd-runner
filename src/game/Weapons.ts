export type WeaponId =
  | 'pistol'
  | 'smg'
  | 'assault_rifle'
  | 'shotgun'
  | 'laser';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  fireRate: number;
  spread: number;
  meleeMul: number;
  tracerColor: number;
  tracerScale: number;
  projectileSpeed: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    damage: 14,
    fireRate: 1.0,
    spread: 0.08,
    meleeMul: 1.0,
    tracerColor: 0xffd24a,
    tracerScale: 1.0,
    projectileSpeed: 42,
  },
  smg: {
    id: 'smg',
    name: 'SMG',
    damage: 11,
    fireRate: 2.4,
    spread: 0.14,
    meleeMul: 1.1,
    tracerColor: 0xffee66,
    tracerScale: 0.85,
    projectileSpeed: 48,
  },
  assault_rifle: {
    id: 'assault_rifle',
    name: 'Assault Rifle',
    damage: 32,
    fireRate: 1.35,
    spread: 0.06,
    meleeMul: 1.25,
    tracerColor: 0xffaa33,
    tracerScale: 1.35,
    projectileSpeed: 55,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    damage: 48,
    fireRate: 0.85,
    spread: 0.32,
    meleeMul: 1.45,
    tracerColor: 0xff8844,
    tracerScale: 1.5,
    projectileSpeed: 38,
  },
  laser: {
    id: 'laser',
    name: 'Laser',
    damage: 22,
    fireRate: 4.2,
    spread: 0.04,
    meleeMul: 1.6,
    tracerColor: 0x66ffff,
    tracerScale: 1.1,
    projectileSpeed: 70,
  },
};

export const WEAPON_ORDER: WeaponId[] = [
  'pistol',
  'smg',
  'assault_rifle',
  'shotgun',
  'laser',
];

export function getWeapon(id: WeaponId | string): WeaponDef {
  return WEAPONS[id as WeaponId] ?? WEAPONS.pistol;
}

export function armyDps(unitCount: number, weaponId: WeaponId | string): number {
  const w = getWeapon(weaponId);
  return Math.max(1, unitCount) * w.damage * w.fireRate;
}

/** Damage dealt by one synchronized volley (all soldiers). */
export function damagePerHit(unitCount: number, weaponId: WeaponId | string): number {
  const w = getWeapon(weaponId);
  return Math.max(1, unitCount) * w.damage;
}

/** Remaining hits to kill at current squad DPS model. */
export function hitsRemaining(
  hp: number,
  unitCount: number,
  weaponId: WeaponId | string,
): number {
  if (hp <= 0) return 0;
  return Math.max(1, Math.ceil(hp / damagePerHit(unitCount, weaponId)));
}

/**
 * Boss hit counter. Uses the strongest volley seen in this fight so a smaller
 * army cannot make the remaining-hit number climb. The shown value only falls
 * as boss HP falls, and it stays at least 1 until the boss is dead.
 */
export function bossHitsRemaining(
  hp: number,
  unitCount: number,
  weaponId: WeaponId | string,
  previousBasis: number,
  previousShown: number | undefined,
): { hits: number; basis: number } {
  const basis = Math.max(previousBasis, damagePerHit(unitCount, weaponId));
  const computed = hp <= 0 ? 0 : Math.max(1, Math.ceil(hp / basis));
  const hits = previousShown == null ? computed : Math.min(previousShown, computed);
  return { hits, basis };
}
