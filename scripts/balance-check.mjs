/**
 * Dual-path Power Curve (DPPC) — revised
 *
 * Layout: ~6.5z gaps, low base gate values, tiny shootGain.
 * Bosses: close engage only + BOSS_DAMAGE_FACTOR soak; TTK mini~4s / final~7.5s.
 * No runtime army/gate caps. Keep LEVELS in sync with levels.config.ts
 */
const BOSS_DAMAGE_FACTOR = 0.38;
const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0, meleeMul: 1.0 },
  smg: { damage: 11, fireRate: 2.4, meleeMul: 1.1 },
  assault_rifle: { damage: 32, fireRate: 1.35, meleeMul: 1.25 },
  shotgun: { damage: 48, fireRate: 0.85, meleeMul: 1.45 },
  laser: { damage: 22, fireRate: 4.2, meleeMul: 1.6 },
};
const BANDS = {
  1: [24, 41],
  2: [19, 33],
  3: [23, 39],
  4: [28, 48],
  5: [27, 46],
  6: [32, 54],
  7: [30, 52],
  8: [33, 57],
  9: [38, 64],
  10: [40, 68],
};
const DESIGN_PEAK_ALERT = 56;
const LEVELS = [
  {
    levelId: 1, name: 'Boot Camp', length: 113, baseSpeed: 9.2, startingUnits: 5, startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 66, weaponId: 'smg' },
      { type: 'zombie_horde', count: 58, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 100, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'weapon_target', hp: 108, weaponId: 'smg' },
      { type: 'static_hazard' },
      { type: 'boss', hp: 1000, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'zombie_horde', count: 114, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'boss', hp: 2500, mini: false, rewardWeapon: 'smg' },
    ],
  },
  {
    levelId: 2, name: 'Canyon Push', length: 133, baseSpeed: 9.4, startingUnits: 6, startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 96, weaponId: 'smg' },
      { type: 'zombie_horde', count: 74, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 88, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'weapon_target', hp: 169, weaponId: 'assault_rifle' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 124, hpPerZombie: 10 },
      { type: 'boss', hp: 1250, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 154, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 193, weaponId: 'assault_rifle' },
      { type: 'boss', hp: 3200, mini: false, rewardWeapon: 'assault_rifle' },
    ],
  },
  {
    levelId: 3, name: 'Night Raid', length: 133, baseSpeed: 9.6, startingUnits: 7, startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 133, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', count: 88, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 78, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'weapon_target', hp: 217, weaponId: 'shotgun' },
      { type: 'boss', hp: 1300, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 168, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'zombie_horde', count: 142, hpPerZombie: 11 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'boss', hp: 3600, mini: false, rewardWeapon: 'shotgun' },
    ],
  },
  {
    levelId: 4, name: 'Bridge War', length: 146, baseSpeed: 9.7, startingUnits: 8, startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 145, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', count: 100, hpPerZombie: 10 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'zombie_horde', count: 116, hpPerZombie: 11 },
      { type: 'weapon_target', hp: 242, weaponId: 'shotgun' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'zombie_horde', count: 154, hpPerZombie: 11 },
      { type: 'boss', hp: 1750, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 190, hpPerZombie: 11 },
      { type: 'weapon_target', hp: 266, weaponId: 'shotgun' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'zombie_horde', count: 168, hpPerZombie: 12 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'boss', hp: 4400, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 5, name: 'Final Breach', length: 146, baseSpeed: 9.8, startingUnits: 9, startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 181, weaponId: 'shotgun' },
      { type: 'zombie_horde', count: 116, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 100, hpPerZombie: 11 },
      { type: 'boss', hp: 1450, mini: true },
      { type: 'weapon_target', hp: 290, weaponId: 'laser' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'zombie_horde', count: 204, hpPerZombie: 12 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'boss', hp: 4050, mini: true },
      { type: 'zombie_horde', count: 188, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 314, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'boss', hp: 9500, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 6, name: 'Speed Gauntlet', length: 159, baseSpeed: 10.4, startingUnits: 9, startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 110, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 205, weaponId: 'shotgun' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 98, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'boss', hp: 1850, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'zombie_horde', count: 198, hpPerZombie: 12 },
      { type: 'weapon_target', hp: 290, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'zombie_horde', count: 180, hpPerZombie: 12 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'boss', hp: 5600, mini: true },
      { type: 'zombie_horde', count: 216, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'boss', hp: 11300, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 7, name: 'Overlord March', length: 172, baseSpeed: 10.1, startingUnits: 10, startingWeapon: 'shotgun',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 193, weaponId: 'shotgun' },
      { type: 'zombie_horde', count: 116, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 106, hpPerZombie: 12 },
      { type: 'boss', hp: 1550, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'weapon_target', hp: 290, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 136, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'boss', hp: 4350, mini: true },
      { type: 'zombie_horde', count: 192, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 338, weaponId: 'laser' },
      { type: 'zombie_horde', count: 224, hpPerZombie: 13 },
      { type: 'boss', hp: 4900, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 238, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'boss', hp: 10800, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 8, name: 'Fog Siege', length: 152, baseSpeed: 10.2, startingUnits: 10, startingWeapon: 'shotgun',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 217, weaponId: 'laser' },
      { type: 'zombie_horde', count: 126, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 116, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'boss', hp: 4500, mini: true },
      { type: 'weapon_target', hp: 314, weaponId: 'laser' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'zombie_horde', count: 224, hpPerZombie: 13 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'boss', hp: 5500, mini: true },
      { type: 'zombie_horde', count: 208, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 246, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'weapon_target', hp: 338, weaponId: 'laser' },
      { type: 'boss', hp: 11850, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 9, name: 'Iron Corridor', length: 165, baseSpeed: 9.9, startingUnits: 11, startingWeapon: 'laser',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 114, hpPerZombie: 15 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 266, weaponId: 'laser' },
      { type: 'zombie_horde', count: 136, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'boss', hp: 4800, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'zombie_horde', count: 156, hpPerZombie: 14 },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'boss', hp: 5750, mini: true },
      { type: 'zombie_horde', count: 220, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'weapon_target', hp: 363, weaponId: 'laser' },
      { type: 'zombie_horde', count: 254, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 238, hpPerZombie: 15 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'boss', hp: 13450, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 10, name: 'Last Stand', length: 172, baseSpeed: 10.2, startingUnits: 12, startingWeapon: 'laser',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'zombie_horde', count: 138, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.005 }, right: { op: 'add', value: 2, shootGain: 0.1 } },
      { type: 'weapon_target', hp: 290, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 144, hpPerZombie: 13 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 4, shootGain: 0.3 } },
      { type: 'boss', hp: 5050, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'zombie_horde', count: 166, hpPerZombie: 14 },
      { type: 'static_hazard' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'boss', hp: 5900, mini: true },
      { type: 'zombie_horde', count: 236, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'weapon_target', hp: 387, weaponId: 'laser' },
      { type: 'zombie_horde', count: 266, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'static_hazard' },
      { type: 'boss', hp: 6750, mini: true },
      { type: 'zombie_horde', count: 278, hpPerZombie: 15 },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'subtract', value: 3, shootGain: 0.3 } },
      { type: 'gate_pair', left: { op: 'add', value: 1, shootGain: 0.1 }, right: { op: 'divide', value: 2, shootGain: 0.06 } },
      { type: 'boss', hp: 14200, mini: false, rewardWeapon: 'laser' },
    ],
  },
];

function dps(units, weaponId) {
  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  return Math.max(1, units) * w.damage * w.fireRate;
}
function floorArmy(n) { return Math.max(1, Math.floor(n)); }
function applyGate(units, op, value) {
  let n = units;
  switch (op) {
    case 'add': n = units + Math.round(value); break;
    case 'multiply': n = Math.floor(units * value); break;
    case 'subtract': n = units - Math.round(value); break;
    case 'divide': n = Math.floor(units / Math.max(1, value)); break;
  }
  return floorArmy(n);
}
function shootBuff(side, optimal) {
  if (!side) return side;
  const s = { ...side };
  if (!optimal) return s;
  if (s.op === 'add') s.value = s.value + 2;
  else if (s.op === 'multiply') s.value = Math.round((s.value + 0.12) * 100) / 100;
  else if (s.op === 'subtract') {
    s.value = Math.max(0, s.value - 2);
    if (s.value <= 0) { s.op = 'add'; s.value = 1; }
  } else if (s.op === 'divide') {
    s.value = Math.max(1, s.value - 0.3);
    if (s.value <= 1.05) { s.op = 'add'; s.value = 1; }
  }
  return s;
}
function chooseGate(units, left, right, optimal) {
  const L = shootBuff(left, optimal), R = shootBuff(right, optimal);
  return optimal
    ? Math.max(applyGate(units, L.op, L.value), applyGate(units, R.op, R.value))
    : Math.min(applyGate(units, L.op, L.value), applyGate(units, R.op, R.value));
}
function melee(player, weaponId, count, hpPer) {
  const mul = (WEAPONS[weaponId] || WEAPONS.pistol).meleeMul;
  const pStr = player * mul, hStr = count * Math.max(1, hpPer / 10);
  if (pStr >= hStr) return floorArmy(Math.max(1, player - Math.max(1, Math.ceil(hStr / mul))));
  return 0;
}
function simulate(level, optimal) {
  let units = level.startingUnits, peak = units, weapon = level.startingWeapon, time = 0, bossTtks = [];
  for (const e of level.entities) {
    if (e.type === 'gate_pair') { units = chooseGate(units, e.left, e.right, optimal); peak = Math.max(peak, units); }
    else if (e.type === 'weapon_target') {
      const need = e.hp / dps(units, weapon); time += need;
      if (optimal || need < 4.5) weapon = e.weaponId;
    } else if (e.type === 'zombie_horde') {
      const melt = (e.count * e.hpPerZombie) / dps(units, weapon); time += Math.min(melt, 2.8);
      if (melt > 2.8) { units = melee(units, weapon, e.count, e.hpPerZombie); if (units < 1) return { win: false, units: 0, peak, weapon, time, bossTtks }; }
    } else if (e.type === 'static_hazard') {
      if (!optimal) units = floorArmy(Math.max(1, units - Math.ceil(units * 0.14)));
    } else if (e.type === 'boss') {
      const melt = e.hp / (dps(units, weapon) * BOSS_DAMAGE_FACTOR);
      time += melt; bossTtks.push({ mini: !!e.mini, ttk: melt });
      const cap = e.mini ? 7.0 : 12.0;
      if (melt > cap) return { win: false, units, peak, weapon, time, bossTtks, reason: 'boss_ttk' };
      if (e.rewardWeapon) weapon = e.rewardWeapon;
      if (!optimal) units = floorArmy(Math.max(1, units - Math.ceil(units * (e.mini ? 0.1 : 0.15))));
    }
  }
  return { win: units >= 1, units, peak, weapon, time, bossTtks };
}
console.log('Crowd Runner DPPC balance check (revised)');
console.log(`levels=${LEVELS.length}  gap~6.5  low gates  boss soak=${BOSS_DAMAGE_FACTOR}`);
let allPass = true;
for (const level of LEVELS) {
  const opt = simulate(level, true), sloppy = simulate(level, false);
  const [lo, hi] = BANDS[level.levelId] || [15, 50];
  const inBand = opt.peak >= lo && opt.peak <= hi;
  const natural = opt.peak < DESIGN_PEAK_ALERT;
  const skillGap = opt.units >= sloppy.units + 5 || (!sloppy.win && opt.win);
  const bossOk = (opt.bossTtks || []).every((b) =>
    b.mini ? b.ttk >= 2.8 && b.ttk <= 7.0 : b.ttk >= 5.0 && b.ttk <= 12.0,
  );
  const pass = opt.win && inBand && natural && skillGap && bossOk && opt.time < 180;
  allPass = allPass && pass;
  console.log(`L${level.levelId} ${level.name}`);
  console.log(`  optimal peak=${opt.peak} end=${opt.units} weapon=${opt.weapon} time≈${opt.time.toFixed(1)}s win=${opt.win}`);
  console.log(`  sloppy  peak=${sloppy.peak} end=${sloppy.units} weapon=${sloppy.weapon} time≈${sloppy.time.toFixed(1)}s win=${sloppy.win}`);
  console.log(`  band=[${lo},${hi}] inBand=${inBand} natural=${natural} skillGap=${skillGap} bossOk=${bossOk} ttks=${JSON.stringify(opt.bossTtks)} → ${pass ? 'PASS' : 'FAIL'}\n`);
}
if (!allPass) { console.error('Balance check FAILED'); process.exit(1); }
console.log(`All ${LEVELS.length} levels PASS (DPPC revised).`);
