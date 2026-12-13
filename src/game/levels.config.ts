import type { WeaponId } from './Weapons';

export type GateOp = 'add' | 'multiply' | 'subtract' | 'divide';

/**
 * Shootable gate side.
 * - shootGain: value delta per registered hit while aiming at this side
 * - maxValue: optional hard cap (omit for uncapped add gates)
 * - shootable: default true for add/mul/sub; divide usually false
 */
export interface GateSide {
  op: GateOp;
  value: number;
  shootGain?: number;
  maxValue?: number;
  shootable?: boolean;
}

export type LevelEntity =
  | {
      type: 'gate_pair';
      z: number;
      left: GateSide;
      right: GateSide;
      halfWidth?: number;
    }
  | {
      type: 'weapon_target';
      z: number;
      x: number;
      hp: number;
      weaponId: WeaponId;
    }
  | {
      type: 'static_hazard';
      z: number;
      x: number;
      width: number;
      depth?: number;
      subtype: 'spikes' | 'wall' | 'saw' | 'pit' | 'laser';
      frontal?: boolean;
    }
  | {
      type: 'zombie_horde';
      z: number;
      x: number;
      count: number;
      hpPerZombie: number;
      /** 0 = standing pack */
      moveSpeed: number;
      /** Composition: mixed (default), runners, tanks, normal */
      mix?: 'mixed' | 'runners' | 'tanks' | 'normal';
    }
  | {
      type: 'boss';
      z: number;
      name: string;
      hp: number;
      size: number;
      rewardWeapon?: WeaponId;
      attack?: 'slam' | 'barrel';
      /** Mid-level elite; does not arm the finish line */
      mini?: boolean;
    };

export interface LevelDef {
  levelId: number;
  name: string;
  /** Short Czech blurb / gimmick */
  gimmick: string;
  length: number;
  baseSpeed: number;
  startingUnits: number;
  startingWeapon: WeaponId;
  theme: {
    sky: number;
    ground: number;
    accent: number;
  };
  entities: LevelEntity[];
}

/** Add gates are uncapped — shooting can grow value without a 36 ceiling. */
function add(v: number, gain = 1): GateSide {
  return { op: 'add', value: v, shootGain: gain, shootable: true };
}
function mul(v: number, gain = 0.05, max = 3.5): GateSide {
  return { op: 'multiply', value: v, shootGain: gain, maxValue: max, shootable: true };
}
function sub(v: number, gain = 1, max = 24): GateSide {
  return { op: 'subtract', value: v, shootGain: gain, maxValue: max, shootable: true };
}
function div(v: number): GateSide {
  return { op: 'divide', value: v, shootable: false };
}

/**
 * Difficulty curve (documented):
 * L1 tutorial length ~280 — shootable + gates, light hordes, 1 mini, soft boss
 * L2 canyon dodge — walls/saws, standing packs
 * L3 night lasers — repair negative gates, dual lasers
 * L4 bridge war — dense melee, shotgun focus
 * L5 breach — laser weapons, heavy bosses
 * L6 gauntlet — speed up, many hazards, shoot-to-fix subtract
 * L7 finale — longest, stacked minis + overlord
 */
export const LEVELS: LevelDef[] = [
  {
    levelId: 1,
    name: 'Boot Camp',
    gimmick: 'Tutorial: střílej brány a bedny',
    length: 280,
    baseSpeed: 8.0,
    startingUnits: 5,
    startingWeapon: 'pistol',
    theme: { sky: 0x87b8e8, ground: 0x6b8f4e, accent: 0x3d6bb3 },
    entities: [
      { type: 'gate_pair', z: 16, left: add(4), right: add(6) },
      { type: 'gate_pair', z: 32, left: mul(2), right: add(8) },
      { type: 'weapon_target', z: 48, x: 0, hp: 70, weaponId: 'smg' },
      // First charge after SMG pickup — visible rush without wiping 5 starters
      { type: 'zombie_horde', z: 58, x: 0, count: 22, hpPerZombie: 6, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'zombie_horde', z: 62, x: 0, count: 28, hpPerZombie: 8, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'gate_pair', z: 78, left: add(10), right: add(5) },
      { type: 'static_hazard', z: 92, x: -3, width: 2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 108, x: 1.5, count: 36, hpPerZombie: 8, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 124, left: add(12), right: sub(6) },
      { type: 'weapon_target', z: 140, x: -2, hp: 120, weaponId: 'smg' },
      { type: 'static_hazard', z: 155, x: 2.8, width: 2.2, subtype: 'saw' },
      {
        type: 'boss',
        z: 175,
        name: 'Trainee Captain',
        hp: 480,
        size: 1.8,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 195, left: mul(2), right: add(15) },
      { type: 'zombie_horde', z: 215, x: 0, count: 43, hpPerZombie: 9, moveSpeed: 5.9, mix: 'mixed' },
      { type: 'gate_pair', z: 235, left: add(18), right: add(10) },
      {
        type: 'boss',
        z: 265,
        name: 'Drill Sergeant',
        hp: 900,
        size: 2.3,
        rewardWeapon: 'smg',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 2,
    name: 'Canyon Push',
    gimmick: 'Stěny a pily — vyhýbej se X',
    length: 320,
    baseSpeed: 8.3,
    startingUnits: 6,
    startingWeapon: 'pistol',
    theme: { sky: 0xe8c48a, ground: 0xb8956a, accent: 0xc45c2a },
    entities: [
      { type: 'gate_pair', z: 14, left: add(8), right: mul(2) },
      { type: 'static_hazard', z: 28, x: 2.6, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'weapon_target', z: 42, x: -2, hp: 110, weaponId: 'smg' },
      { type: 'zombie_horde', z: 56, x: 0, count: 39, hpPerZombie: 10, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'gate_pair', z: 72, left: add(12), right: add(7) },
      { type: 'static_hazard', z: 88, x: -2.5, width: 2.6, subtype: 'saw' },
      { type: 'zombie_horde', z: 104, x: 1, count: 54, hpPerZombie: 10, moveSpeed: 6.3, mix: 'mixed' },
      { type: 'gate_pair', z: 120, left: mul(2), right: add(14) },
      { type: 'weapon_target', z: 138, x: 2, hp: 180, weaponId: 'assault_rifle' },
      { type: 'static_hazard', z: 152, x: 0, width: 2.8, subtype: 'pit' },
      { type: 'zombie_horde', z: 168, x: -1.5, count: 50, hpPerZombie: 11, moveSpeed: 3.8, mix: 'mixed' },
      {
        type: 'boss',
        z: 188,
        name: 'Canyon Scout',
        hp: 900,
        size: 2.0,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 208, left: add(20), right: sub(8) },
      { type: 'static_hazard', z: 224, x: 3, width: 2, subtype: 'spikes' },
      { type: 'static_hazard', z: 224, x: -3, width: 2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 242, x: 0, count: 72, hpPerZombie: 11, moveSpeed: 6.8, mix: 'mixed' },
      { type: 'gate_pair', z: 262, left: mul(2), right: add(22) },
      { type: 'weapon_target', z: 280, x: 0, hp: 220, weaponId: 'assault_rifle' },
      {
        type: 'boss',
        z: 305,
        name: 'Canyon Brute',
        hp: 2200,
        size: 2.7,
        rewardWeapon: 'assault_rifle',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 3,
    name: 'Night Raid',
    gimmick: 'Oprav − brány střelbou + lasery',
    length: 340,
    baseSpeed: 8.5,
    startingUnits: 8,
    startingWeapon: 'smg',
    theme: { sky: 0x1a1f3a, ground: 0x2a3348, accent: 0x5b7cfa },
    entities: [
      { type: 'gate_pair', z: 14, left: mul(2), right: add(10) },
      { type: 'static_hazard', z: 28, x: -3.1, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 28, x: 3.1, width: 1.8, subtype: 'laser' },
      { type: 'weapon_target', z: 44, x: 0, hp: 150, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 60, x: 0, count: 57, hpPerZombie: 12, moveSpeed: 6.6, mix: 'mixed' },
      { type: 'gate_pair', z: 78, left: sub(12, 1, 24), right: add(16) },
      { type: 'static_hazard', z: 94, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'zombie_horde', z: 110, x: 2, count: 46, hpPerZombie: 12, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'gate_pair', z: 128, left: add(18), right: mul(3, 0.05, 3.5) },
      { type: 'weapon_target', z: 146, x: -2, hp: 240, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 168,
        name: 'Night Lieutenant',
        hp: 1200,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 188, left: sub(18, 1, 24), right: add(22) },
      { type: 'static_hazard', z: 204, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 204, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 222, x: -1, count: 81, hpPerZombie: 12, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'gate_pair', z: 242, left: mul(2), right: add(28) },
      { type: 'zombie_horde', z: 260, x: 1.5, count: 64, hpPerZombie: 13, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'static_hazard', z: 278, x: 2, width: 2.6, subtype: 'spikes' },
      { type: 'gate_pair', z: 295, left: add(30), right: div(2) },
      {
        type: 'boss',
        z: 325,
        name: 'Night King',
        hp: 3600,
        size: 2.9,
        rewardWeapon: 'shotgun',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 4,
    name: 'Bridge War',
    gimmick: 'Husté melee hordy na mostě',
    length: 360,
    baseSpeed: 8.7,
    startingUnits: 10,
    startingWeapon: 'smg',
    theme: { sky: 0x6a9bb8, ground: 0x5a6470, accent: 0xd4a017 },
    entities: [
      { type: 'gate_pair', z: 12, left: add(12), right: mul(2) },
      { type: 'weapon_target', z: 28, x: 2, hp: 140, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 44, x: 0, count: 72, hpPerZombie: 12, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'static_hazard', z: 60, x: -2.4, width: 2.6, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 76, left: mul(2), right: add(24) },
      { type: 'zombie_horde', z: 92, x: -1.5, count: 86, hpPerZombie: 13, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'weapon_target', z: 110, x: 0, hp: 260, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 126, x: 2.8, width: 2.2, subtype: 'pit' },
      { type: 'gate_pair', z: 142, left: add(28), right: sub(10) },
      { type: 'zombie_horde', z: 158, x: 1, count: 63, hpPerZombie: 14, moveSpeed: 3.8, mix: 'mixed' },
      {
        type: 'boss',
        z: 180,
        name: 'Bridge Warden',
        hp: 1600,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 200, left: mul(2), right: add(32) },
      { type: 'static_hazard', z: 216, x: 0, width: 3, subtype: 'saw' },
      { type: 'zombie_horde', z: 234, x: 0, count: 99, hpPerZombie: 14, moveSpeed: 5.3, mix: 'mixed' },
      { type: 'weapon_target', z: 252, x: -2, hp: 300, weaponId: 'shotgun' },
      { type: 'gate_pair', z: 270, left: add(36), right: div(2) },
      { type: 'zombie_horde', z: 290, x: 2, count: 75, hpPerZombie: 14, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'static_hazard', z: 308, x: -3, width: 2, subtype: 'spikes' },
      { type: 'gate_pair', z: 325, left: mul(2), right: add(40) },
      {
        type: 'boss',
        z: 348,
        name: 'Bridge Titan',
        hp: 5200,
        size: 3.1,
        rewardWeapon: 'laser',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 5,
    name: 'Final Breach',
    gimmick: 'Laserová zbraň a dvojité minisy',
    length: 380,
    baseSpeed: 8.9,
    startingUnits: 12,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x4a2030, ground: 0x3a3038, accent: 0xff3344 },
    entities: [
      { type: 'gate_pair', z: 12, left: mul(2), right: add(16) },
      { type: 'static_hazard', z: 26, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'weapon_target', z: 42, x: -2, hp: 200, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 58, x: 0, count: 90, hpPerZombie: 15, moveSpeed: 5.1, mix: 'mixed' },
      { type: 'gate_pair', z: 76, left: add(30), right: mul(3, 0.05, 3.5) },
      { type: 'static_hazard', z: 92, x: -3.1, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 92, x: 3.1, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 110, x: 1.5, count: 72, hpPerZombie: 15, moveSpeed: 3.8, mix: 'mixed' },
      {
        type: 'boss',
        z: 132,
        name: 'Breach Enforcer',
        hp: 1800,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'weapon_target', z: 152, x: 0, hp: 340, weaponId: 'laser' },
      { type: 'gate_pair', z: 170, left: sub(22, 1, 28), right: add(40) },
      { type: 'zombie_horde', z: 190, x: -1, count: 108, hpPerZombie: 16, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'static_hazard', z: 208, x: 2.2, width: 2.8, subtype: 'spikes' },
      { type: 'gate_pair', z: 226, left: mul(2), right: add(45) },
      {
        type: 'boss',
        z: 248,
        name: 'Breach Captain',
        hp: 2400,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 270, x: 0, count: 99, hpPerZombie: 16, moveSpeed: 5.6, mix: 'mixed' },
      { type: 'gate_pair', z: 290, left: add(50), right: div(2) },
      { type: 'weapon_target', z: 310, x: 2, hp: 380, weaponId: 'laser' },
      { type: 'static_hazard', z: 328, x: -2.5, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 345, left: mul(2), right: add(55) },
      {
        type: 'boss',
        z: 368,
        name: 'Breach Overlord',
        hp: 7800,
        size: 3.4,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 6,
    name: 'Speed Gauntlet',
    gimmick: 'Vyšší tempo + střílej − brány',
    length: 400,
    baseSpeed: 9.6,
    startingUnits: 14,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x2a4a3a, ground: 0x3d5548, accent: 0x44ffaa },
    entities: [
      { type: 'gate_pair', z: 12, left: add(14), right: mul(2) },
      { type: 'static_hazard', z: 24, x: 2.5, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 40, x: 0, count: 64, hpPerZombie: 14, moveSpeed: 5.8, mix: 'mixed' },
      { type: 'gate_pair', z: 56, left: sub(16, 1, 28), right: add(20) },
      { type: 'weapon_target', z: 72, x: -2, hp: 220, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 88, x: 0, width: 2.6, subtype: 'saw' },
      { type: 'zombie_horde', z: 104, x: 2, count: 54, hpPerZombie: 14, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'gate_pair', z: 120, left: mul(2), right: add(28) },
      { type: 'static_hazard', z: 136, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 136, x: 3, width: 1.8, subtype: 'laser' },
      {
        type: 'boss',
        z: 158,
        name: 'Gauntlet Runner',
        hp: 2000,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 178, left: sub(20, 1, 28), right: add(32) },
      { type: 'zombie_horde', z: 196, x: 0, count: 90, hpPerZombie: 15, moveSpeed: 6.1, mix: 'mixed' },
      { type: 'weapon_target', z: 214, x: 1.5, hp: 320, weaponId: 'laser' },
      { type: 'static_hazard', z: 230, x: -2.2, width: 2.4, subtype: 'pit' },
      { type: 'gate_pair', z: 248, left: mul(3, 0.05, 3.5), right: add(36) },
      { type: 'zombie_horde', z: 266, x: -1, count: 79, hpPerZombie: 15, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'static_hazard', z: 282, x: 2.6, width: 2.2, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 300, left: add(42), right: div(2) },
      {
        type: 'boss',
        z: 322,
        name: 'Gauntlet Ace',
        hp: 2600,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 344, x: 0, count: 108, hpPerZombie: 16, moveSpeed: 6.2, mix: 'mixed' },
      { type: 'gate_pair', z: 362, left: mul(2), right: add(48) },
      { type: 'weapon_target', z: 378, x: 0, hp: 360, weaponId: 'laser' },
      {
        type: 'boss',
        z: 392,
        name: 'Gauntlet Prime',
        hp: 9000,
        size: 3.2,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 7,
    name: 'Overlord March',
    gimmick: 'Nejdelší: 3 minisy + Overlord',
    length: 420,
    baseSpeed: 9.0,
    startingUnits: 16,
    startingWeapon: 'shotgun',
    theme: { sky: 0x1a1028, ground: 0x2a2438, accent: 0xcc66ff },
    entities: [
      { type: 'gate_pair', z: 12, left: mul(2), right: add(18) },
      { type: 'weapon_target', z: 28, x: 0, hp: 200, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 44, x: 0, count: 81, hpPerZombie: 15, moveSpeed: 5.1, mix: 'mixed' },
      { type: 'gate_pair', z: 60, left: add(24), right: sub(12) },
      { type: 'static_hazard', z: 76, x: 2.8, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 92, x: -1.5, count: 68, hpPerZombie: 15, moveSpeed: 3.8, mix: 'mixed' },
      {
        type: 'boss',
        z: 112,
        name: 'Herald I',
        hp: 2200,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 132, left: mul(2), right: add(30) },
      { type: 'weapon_target', z: 150, x: -2, hp: 320, weaponId: 'laser' },
      { type: 'static_hazard', z: 166, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 166, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 184, x: 1, count: 99, hpPerZombie: 16, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 202, left: sub(24, 1, 28), right: add(40) },
      {
        type: 'boss',
        z: 224,
        name: 'Herald II',
        hp: 2800,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 246, x: 0, count: 90, hpPerZombie: 16, moveSpeed: 3.8, mix: 'mixed' },
      { type: 'gate_pair', z: 264, left: mul(3, 0.05, 3.5), right: add(48) },
      { type: 'static_hazard', z: 280, x: 0, width: 3, subtype: 'saw' },
      { type: 'weapon_target', z: 298, x: 2, hp: 400, weaponId: 'laser' },
      { type: 'zombie_horde', z: 316, x: -1, count: 117, hpPerZombie: 17, moveSpeed: 5.8, mix: 'mixed' },
      {
        type: 'boss',
        z: 338,
        name: 'Herald III',
        hp: 3400,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 358, left: add(55), right: div(2) },
      { type: 'static_hazard', z: 374, x: -2.4, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'zombie_horde', z: 390, x: 0, count: 126, hpPerZombie: 17, moveSpeed: 5.9, mix: 'mixed' },
      { type: 'gate_pair', z: 400, left: mul(2), right: add(60) },
      {
        type: 'boss',
        z: 412,
        name: 'March Overlord',
        hp: 11000,
        size: 3.6,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
];

export function getLevel(id: number): LevelDef {
  return LEVELS.find((l) => l.levelId === id) ?? LEVELS[0];
}

/** Defaults when level data omits shoot fields. Add gates: no max (Infinity). */
export function gateShootDefaults(side: GateSide): {
  shootGain: number;
  maxValue: number;
  shootable: boolean;
} {
  const shootable = side.shootable ?? side.op !== 'divide';
  if (side.op === 'multiply') {
    return { shootGain: side.shootGain ?? 0.05, maxValue: side.maxValue ?? 3.5, shootable };
  }
  if (side.op === 'subtract') {
    return { shootGain: side.shootGain ?? 1, maxValue: side.maxValue ?? 24, shootable };
  }
  if (side.op === 'divide') {
    return { shootGain: 0, maxValue: side.value, shootable: false };
  }
  // Uncapped add — Daniel feedback: remove the 36 ceiling
  return {
    shootGain: side.shootGain ?? 1,
    maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
    shootable,
  };
}
