/**
 * Dual-path Power Curve (DPPC) balance check
 *
 * Method:
 *  1) Simulate optimal play (best gate + soft shoot buffs + melt) and sloppy play
 *     (worse gate, no shoot buffs, hazard chips).
 *  2) Score each level against a peak-army band and skill gap.
 *  3) Fail if optimal balloons past MAX_ARMY or can't win, or if skill gap is flat.
 *
 * Keep LEVELS entity lists in sync with src/game/levels.config.ts
 * Design rule: ≤1 ×2 gate per level; add soft-cap 10; MAX_ARMY=60.
 */
const MAX_ARMY = 60;

const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0, meleeMul: 1.0 },
  smg: { damage: 11, fireRate: 2.4, meleeMul: 1.1 },
  assault_rifle: { damage: 32, fireRate: 1.35, meleeMul: 1.25 },
  shotgun: { damage: 48, fireRate: 0.85, meleeMul: 1.45 },
  laser: { damage: 22, fireRate: 4.2, meleeMul: 1.6 },
};

const BANDS = {
  1: [23, 37],
  2: [24, 39],
  3: [24, 38],
  4: [28, 45],
  5: [30, 48],
  6: [36, 57],
  7: [37, 60],
  8: [37, 60],
  9: [41, 60],
  10: [48, 60],
};

const LEVELS = [
  {
    levelId: 1, name: 'Boot Camp', length: 260, baseSpeed: 8.0, startingUnits: 5, startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 55, weaponId: 'smg' },
      { type: 'zombie_horde', count: 48, hpPerZombie: 7 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 56, hpPerZombie: 7 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 4, shootGain: 1, maxValue: 20 } },
      { type: 'weapon_target', hp: 90, weaponId: 'smg' },
      { type: 'static_hazard' },
      { type: 'boss', hp: 1450, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 64, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 3950, mini: false, rewardWeapon: 'smg' },
    ],
  },
  {
    levelId: 2, name: 'Canyon Push', length: 290, baseSpeed: 8.2, startingUnits: 6, startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 80, weaponId: 'smg' },
      { type: 'zombie_horde', count: 60, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 72, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 140, weaponId: 'assault_rifle' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 68, hpPerZombie: 9 },
      { type: 'boss', hp: 2450, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 4, shootGain: 1, maxValue: 20 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 84, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 160, weaponId: 'assault_rifle' },
      { type: 'boss', hp: 6850, mini: false, rewardWeapon: 'assault_rifle' },
    ],
  },
  {
    levelId: 3, name: 'Night Raid', length: 310, baseSpeed: 8.4, startingUnits: 7, startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 110, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', count: 70, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 62, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 180, weaponId: 'shotgun' },
      { type: 'boss', hp: 1900, mini: true },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 90, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 76, hpPerZombie: 10 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'boss', hp: 6250, mini: false, rewardWeapon: 'shotgun' },
    ],
  },
  {
    levelId: 4, name: 'Bridge War', length: 320, baseSpeed: 8.5, startingUnits: 8, startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 120, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', count: 78, hpPerZombie: 9 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 92, hpPerZombie: 10 },
      { type: 'weapon_target', hp: 200, weaponId: 'shotgun' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 80, hpPerZombie: 10 },
      { type: 'boss', hp: 2400, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 100, hpPerZombie: 10 },
      { type: 'weapon_target', hp: 220, weaponId: 'shotgun' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 88, hpPerZombie: 11 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'boss', hp: 7450, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 5, name: 'Final Breach', length: 340, baseSpeed: 8.6, startingUnits: 9, startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 150, weaponId: 'shotgun' },
      { type: 'zombie_horde', count: 88, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 76, hpPerZombie: 10 },
      { type: 'boss', hp: 2350, mini: true },
      { type: 'weapon_target', hp: 240, weaponId: 'laser' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 104, hpPerZombie: 11 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 6700, mini: true },
      { type: 'zombie_horde', count: 96, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 260, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'boss', hp: 17750, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 6, name: 'Speed Gauntlet', length: 350, baseSpeed: 9.2, startingUnits: 9, startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 82, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 170, weaponId: 'shotgun' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 74, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'boss', hp: 3050, mini: true },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 100, hpPerZombie: 11 },
      { type: 'weapon_target', hp: 240, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 90, hpPerZombie: 11 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'boss', hp: 9150, mini: true },
      { type: 'zombie_horde', count: 108, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 21300, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 7, name: 'Overlord March', length: 370, baseSpeed: 8.8, startingUnits: 10, startingWeapon: 'shotgun',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 160, weaponId: 'shotgun' },
      { type: 'zombie_horde', count: 86, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 78, hpPerZombie: 11 },
      { type: 'boss', hp: 1600, mini: true },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 240, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 100, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 8150, mini: true },
      { type: 'zombie_horde', count: 94, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 280, weaponId: 'laser' },
      { type: 'zombie_horde', count: 110, hpPerZombie: 12 },
      { type: 'boss', hp: 8750, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 116, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 22200, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 8, name: 'Fog Siege', length: 360, baseSpeed: 8.9, startingUnits: 10, startingWeapon: 'shotgun',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 180, weaponId: 'laser' },
      { type: 'zombie_horde', count: 90, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 84, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 7300, mini: true },
      { type: 'weapon_target', hp: 260, weaponId: 'laser' },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 } },
      { type: 'zombie_horde', count: 108, hpPerZombie: 12 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 8750, mini: true },
      { type: 'zombie_horde', count: 100, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 118, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 280, weaponId: 'laser' },
      { type: 'boss', hp: 22200, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 9, name: 'Iron Corridor', length: 370, baseSpeed: 8.7, startingUnits: 11, startingWeapon: 'laser',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 80, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 } },
      { type: 'weapon_target', hp: 220, weaponId: 'laser' },
      { type: 'zombie_horde', count: 96, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'boss', hp: 7700, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'zombie_horde', count: 110, hpPerZombie: 13 },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 8950, mini: true },
      { type: 'zombie_horde', count: 104, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 300, weaponId: 'laser' },
      { type: 'zombie_horde', count: 120, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 112, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'boss', hp: 24400, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 10, name: 'Last Stand', length: 390, baseSpeed: 9.0, startingUnits: 12, startingWeapon: 'laser',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'zombie_horde', count: 96, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'subtract', value: 5, shootGain: 1, maxValue: 20 } },
      { type: 'weapon_target', hp: 240, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 100, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.05, maxValue: 2.05 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 8350, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'zombie_horde', count: 114, hpPerZombie: 13 },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 9550, mini: true },
      { type: 'zombie_horde', count: 108, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'subtract', value: 6, shootGain: 1, maxValue: 20 }, right: { op: 'add', value: 3, shootGain: 1, maxValue: 10 } },
      { type: 'weapon_target', hp: 320, weaponId: 'laser' },
      { type: 'zombie_horde', count: 122, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'static_hazard' },
      { type: 'boss', hp: 11000, mini: true },
      { type: 'zombie_horde', count: 128, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 3, shootGain: 1, maxValue: 10 }, right: { op: 'divide', value: 2, shootGain: 0.25 } },
      { type: 'gate_pair', left: { op: 'add', value: 2, shootGain: 1, maxValue: 10 }, right: { op: 'add', value: 1, shootGain: 1, maxValue: 10 } },
      { type: 'boss', hp: 26600, mini: false, rewardWeapon: 'laser' },
    ],
  },
];

function dps(units, weaponId) {
  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  return Math.max(1, units) * w.damage * w.fireRate;
}

function clampArmy(n) {
  return Math.min(MAX_ARMY, Math.max(1, Math.floor(n)));
}

function applyGate(units, op, value) {
  let n = units;
  switch (op) {
    case 'add': n = units + Math.round(value); break;
    case 'multiply': n = Math.floor(units * value); break;
    case 'subtract': n = units - Math.round(value); break;
    case 'divide': n = Math.floor(units / Math.max(1, value)); break;
    default: break;
  }
  return clampArmy(n);
}

function shootBuff(side, optimal) {
  if (!side) return side;
  const s = { ...side };
  if (!optimal) return s;
  if (s.op === 'add') {
    const max = s.maxValue ?? 10;
    s.value = Math.min(max, s.value + 1);
  } else if (s.op === 'multiply') {
    s.value = Math.min(s.maxValue ?? 2.05, Math.round((s.value + 0.05) * 100) / 100);
  } else if (s.op === 'subtract') {
    s.value = Math.max(0, s.value - 3);
    if (s.value <= 0) { s.op = 'add'; s.value = 2; s.maxValue = 10; }
  } else if (s.op === 'divide') {
    s.value = Math.max(1, s.value - 0.5);
    if (s.value <= 1.05) { s.op = 'add'; s.value = 2; s.maxValue = 10; }
  }
  return s;
}

function chooseGate(units, left, right, optimal) {
  const L = shootBuff(left, optimal);
  const R = shootBuff(right, optimal);
  const l = applyGate(units, L.op, L.value);
  const r = applyGate(units, R.op, R.value);
  return optimal ? Math.max(l, r) : Math.min(l, r);
}

function melee(player, weaponId, count, hpPer) {
  const mul = (WEAPONS[weaponId] || WEAPONS.pistol).meleeMul;
  const pStr = player * mul;
  const hStr = count * Math.max(1, hpPer / 10);
  if (pStr >= hStr) {
    const loss = Math.max(1, Math.ceil(hStr / mul));
    return clampArmy(Math.max(1, player - loss));
  }
  return 0;
}

function simulate(level, optimal) {
  let units = level.startingUnits;
  let peak = units;
  let weapon = level.startingWeapon;
  let time = 0;
  let bossTtks = [];

  for (const e of level.entities) {
    if (e.type === 'gate_pair') {
      units = chooseGate(units, e.left, e.right, optimal);
      peak = Math.max(peak, units);
    } else if (e.type === 'weapon_target') {
      const need = e.hp / dps(units, weapon);
      time += need;
      if (optimal || need < 4.5) weapon = e.weaponId;
    } else if (e.type === 'zombie_horde') {
      const melt = (e.count * e.hpPerZombie) / dps(units, weapon);
      time += Math.min(melt, 2.8);
      if (melt > 3.2) {
        units = melee(units, weapon, e.count, e.hpPerZombie);
        if (units < 1) return { win: false, units: 0, peak, weapon, time, bossTtks };
      }
    } else if (e.type === 'static_hazard') {
      if (!optimal) units = clampArmy(Math.max(1, units - Math.ceil(units * 0.14)));
    } else if (e.type === 'boss') {
      const melt = e.hp / dps(units, weapon);
      time += melt;
      bossTtks.push({ mini: !!e.mini, ttk: melt });
      const cap = e.mini ? 5.5 : 9.5;
      if (melt > cap) return { win: false, units, peak, weapon, time, bossTtks, reason: 'boss_ttk' };
      if (e.rewardWeapon) weapon = e.rewardWeapon;
      if (!optimal) units = clampArmy(Math.max(1, units - Math.ceil(units * (e.mini ? 0.07 : 0.11))));
    }
  }
  return { win: units >= 1, units, peak, weapon, time, bossTtks };
}

console.log('Crowd Runner DPPC balance check');
console.log(`MAX_ARMY=${MAX_ARMY}  levels=${LEVELS.length}`);
console.log('Optimal vs sloppy; peak army bands; tense boss TTK.\n');

let allPass = true;
for (const level of LEVELS) {
  const opt = simulate(level, true);
  const sloppy = simulate(level, false);
  const [lo, hi] = BANDS[level.levelId] || [20, 55];
  const inBand = opt.peak >= lo && opt.peak <= hi;
  const underCap = opt.peak <= MAX_ARMY && opt.units <= MAX_ARMY;
  const skillGap = opt.units >= sloppy.units + 6 || (!sloppy.win && opt.win);
  const bossOk = (opt.bossTtks || []).every((b) =>
    b.mini ? b.ttk >= 0.8 && b.ttk <= 5.5 : b.ttk >= 2.0 && b.ttk <= 9.5,
  );
  const pass = opt.win && underCap && inBand && skillGap && bossOk && opt.time < 160;
  allPass = allPass && pass;

  console.log(`L${level.levelId} ${level.name}`);
  console.log(`  optimal peak=${opt.peak} end=${opt.units} weapon=${opt.weapon} time≈${opt.time.toFixed(1)}s win=${opt.win}`);
  console.log(`  sloppy  peak=${sloppy.peak} end=${sloppy.units} weapon=${sloppy.weapon} time≈${sloppy.time.toFixed(1)}s win=${sloppy.win}`);
  console.log(`  band=[${lo},${hi}] inBand=${inBand} skillGap=${skillGap} bossOk=${bossOk} → ${pass ? 'PASS' : 'FAIL'}\n`);
}

if (!allPass) {
  console.error('Balance check FAILED');
  process.exit(1);
}
console.log(`All ${LEVELS.length} levels PASS (DPPC).`);
