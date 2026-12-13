import type { WeaponId } from './Weapons';

export type GateOp = 'add' | 'multiply' | 'subtract' | 'divide';

/**
 * Shootable gate side.
 * - shootGain: value delta per registered hit while aiming at this side
 * - maxValue: optional only; omit for uncapped add/mul (preferred)
 * - shootable: default true for add/mul/sub/div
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
      moveSpeed: number;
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
      mini?: boolean;
    };

export interface LevelDef {
  levelId: number;
  name: string;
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

/**
 * Dual-path Power Curve (DPPC) — difficulty method
 * ------------------------------------------------
 * Simulate optimal vs sloppy play (gate choice + approach-time shoot buffs + melt).
 * Pass criteria per level (design targets — not runtime clamps):
 *  - optimal wins; peak units land in a natural band (no army hard-cap in game)
 *  - sloppy loses OR finishes far weaker (skill gap)
 *  - boss TTK (optimal) in a tense band (mini ~1.5–4s, final ~3–8s)
 *  - underpowered squads risk melee wipe from hordes
 *
 * Authored growth: ≤1 ×2 early per level; small base adds; risk gates after the spike.
 * Gate values are uncapped when shot — extremes must not appear from layout alone.
 */

function add(v: number, gain = 1): GateSide {
  return { op: 'add', value: v, shootGain: gain, shootable: true };
}
function mul(v: number, gain = 0.05): GateSide {
  return { op: 'multiply', value: v, shootGain: gain, shootable: true };
}
function sub(v: number, gain = 1): GateSide {
  return { op: 'subtract', value: v, shootGain: gain, shootable: true };
}
function div(v: number): GateSide {
  return { op: 'divide', value: v, shootGain: 0.25, shootable: true };
}

export const LEVELS: LevelDef[] = [
  {
    levelId: 1,
    name: 'Boot Camp',
    gimmick: 'Tutorial: střílej brány a bedny',
    length: 260,
    baseSpeed: 8.0,
    startingUnits: 5,
    startingWeapon: 'pistol',
    theme: { sky: 0x87b8e8, ground: 0x6b8f4e, accent: 0x3d6bb3 },
    entities: [
      { type: 'gate_pair', z: 14, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 28, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 42, x: 0, hp: 55, weaponId: 'smg' },
      { type: 'zombie_horde', z: 56, x: 0, count: 48, hpPerZombie: 7, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'gate_pair', z: 72, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 86, x: -3, width: 2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 100, x: 1.2, count: 56, hpPerZombie: 7, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 116, left: add(2), right: sub(4) },
      { type: 'weapon_target', z: 130, x: -2, hp: 90, weaponId: 'smg' },
      { type: 'static_hazard', z: 144, x: 2.8, width: 2.2, subtype: 'saw' },
      {
        type: 'boss',
        z: 162,
        name: 'Trainee Captain',
        hp: 1900,
        size: 1.8,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 180, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 198, x: 0, count: 64, hpPerZombie: 8, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 216, left: add(1), right: add(2) },
      {
        type: 'boss',
        z: 245,
        name: 'Drill Sergeant',
        hp: 5300,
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
    length: 290,
    baseSpeed: 8.2,
    startingUnits: 6,
    startingWeapon: 'pistol',
    theme: { sky: 0xe8c48a, ground: 0xb8956a, accent: 0xc45c2a },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'static_hazard', z: 26, x: 2.6, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'weapon_target', z: 40, x: -2, hp: 80, weaponId: 'smg' },
      { type: 'zombie_horde', z: 54, x: 0, count: 60, hpPerZombie: 8, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'gate_pair', z: 70, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 84, x: -2.5, width: 2.6, subtype: 'saw' },
      { type: 'zombie_horde', z: 98, x: 1, count: 72, hpPerZombie: 8, moveSpeed: 5.4, mix: 'mixed' },
      { type: 'gate_pair', z: 114, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 130, x: 2, hp: 140, weaponId: 'assault_rifle' },
      { type: 'static_hazard', z: 144, x: 0, width: 2.8, subtype: 'pit' },
      { type: 'zombie_horde', z: 158, x: -1.2, count: 68, hpPerZombie: 9, moveSpeed: 4.2, mix: 'mixed' },
      {
        type: 'boss',
        z: 176,
        name: 'Canyon Scout',
        hp: 3400,
        size: 2.0,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 194, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 208, x: 3, width: 2, subtype: 'spikes' },
      { type: 'static_hazard', z: 208, x: -3, width: 2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 224, x: 0, count: 84, hpPerZombie: 9, moveSpeed: 5.6, mix: 'mixed' },
      { type: 'gate_pair', z: 242, left: add(1), right: sub(3) },
      { type: 'weapon_target', z: 258, x: 0, hp: 160, weaponId: 'assault_rifle' },
      {
        type: 'boss',
        z: 278,
        name: 'Canyon Brute',
        hp: 9350,
        size: 2.6,
        rewardWeapon: 'assault_rifle',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 3,
    name: 'Night Raid',
    gimmick: 'Oprav − brány střelbou + lasery',
    length: 310,
    baseSpeed: 8.4,
    startingUnits: 7,
    startingWeapon: 'smg',
    theme: { sky: 0x1a1f3a, ground: 0x2a3348, accent: 0x5b7cfa },
    entities: [
      { type: 'gate_pair', z: 12, left: mul(2), right: add(3) },
      { type: 'static_hazard', z: 26, x: -3.1, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 26, x: 3.1, width: 1.8, subtype: 'laser' },
      { type: 'weapon_target', z: 40, x: 0, hp: 110, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 56, x: 0, count: 70, hpPerZombie: 9, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 72, left: sub(6), right: add(2) },
      { type: 'static_hazard', z: 86, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'zombie_horde', z: 100, x: 1.5, count: 62, hpPerZombie: 9, moveSpeed: 4.0, mix: 'mixed' },
      { type: 'gate_pair', z: 116, left: add(1), right: add(2) },
      { type: 'weapon_target', z: 132, x: -2, hp: 180, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 150,
        name: 'Night Lieutenant',
        hp: 2150,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 168, left: sub(5), right: add(2) },
      { type: 'static_hazard', z: 182, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 182, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 198, x: -1, count: 90, hpPerZombie: 9, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 216, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 232, x: 1.2, count: 76, hpPerZombie: 10, moveSpeed: 4.2, mix: 'mixed' },
      { type: 'static_hazard', z: 248, x: 2, width: 2.6, subtype: 'spikes' },
      { type: 'gate_pair', z: 264, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 295,
        name: 'Night King',
        hp: 7450,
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
    length: 320,
    baseSpeed: 8.5,
    startingUnits: 8,
    startingWeapon: 'smg',
    theme: { sky: 0x6a9bb8, ground: 0x5a6470, accent: 0xd4a017 },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'weapon_target', z: 26, x: 2, hp: 120, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 42, x: 0, count: 78, hpPerZombie: 9, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'static_hazard', z: 56, x: -2.4, width: 2.6, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 70, left: mul(2), right: add(3) },
      { type: 'zombie_horde', z: 86, x: -1.2, count: 92, hpPerZombie: 10, moveSpeed: 5.3, mix: 'mixed' },
      { type: 'weapon_target', z: 102, x: 0, hp: 200, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 116, x: 2.8, width: 2.2, subtype: 'pit' },
      { type: 'gate_pair', z: 130, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 146, x: 1, count: 80, hpPerZombie: 10, moveSpeed: 4.2, mix: 'mixed' },
      {
        type: 'boss',
        z: 164,
        name: 'Bridge Warden',
        hp: 3050,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 182, left: add(2), right: sub(5) },
      { type: 'static_hazard', z: 196, x: 0, width: 3, subtype: 'saw' },
      { type: 'zombie_horde', z: 212, x: 0, count: 100, hpPerZombie: 10, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'weapon_target', z: 228, x: -2, hp: 220, weaponId: 'shotgun' },
      { type: 'gate_pair', z: 244, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 260, x: 1.5, count: 88, hpPerZombie: 11, moveSpeed: 4.4, mix: 'mixed' },
      { type: 'static_hazard', z: 276, x: -3, width: 2, subtype: 'spikes' },
      { type: 'gate_pair', z: 290, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 308,
        name: 'Bridge Titan',
        hp: 9400,
        size: 3.0,
        rewardWeapon: 'laser',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 5,
    name: 'Final Breach',
    gimmick: 'Laserová zbraň a dvojité minisy',
    length: 340,
    baseSpeed: 8.6,
    startingUnits: 9,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x4a2030, ground: 0x3a3038, accent: 0xff3344 },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'static_hazard', z: 24, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'weapon_target', z: 38, x: -2, hp: 150, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 54, x: 0, count: 88, hpPerZombie: 10, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 70, left: mul(2), right: add(3) },
      { type: 'static_hazard', z: 84, x: -3.1, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 84, x: 3.1, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 100, x: 1.2, count: 76, hpPerZombie: 10, moveSpeed: 4.2, mix: 'mixed' },
      {
        type: 'boss',
        z: 118,
        name: 'Breach Enforcer',
        hp: 2800,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'weapon_target', z: 136, x: 0, hp: 240, weaponId: 'laser' },
      { type: 'gate_pair', z: 152, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 168, x: -1, count: 104, hpPerZombie: 11, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'static_hazard', z: 184, x: 2.2, width: 2.8, subtype: 'spikes' },
      { type: 'gate_pair', z: 200, left: sub(6), right: add(2) },
      {
        type: 'boss',
        z: 218,
        name: 'Breach Captain',
        hp: 8350,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 236, x: 0, count: 96, hpPerZombie: 11, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 252, left: add(1), right: sub(3) },
      { type: 'weapon_target', z: 268, x: 2, hp: 260, weaponId: 'laser' },
      { type: 'static_hazard', z: 284, x: -2.5, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 300, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 325,
        name: 'Breach Overlord',
        hp: 22200,
        size: 3.3,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 6,
    name: 'Speed Gauntlet',
    gimmick: 'Vyšší tempo + střílej − brány',
    length: 350,
    baseSpeed: 9.2,
    startingUnits: 9,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x2a4a3a, ground: 0x3d5548, accent: 0x44ffaa },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'static_hazard', z: 24, x: 2.5, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 40, x: 0, count: 82, hpPerZombie: 10, moveSpeed: 5.6, mix: 'runners' },
      { type: 'gate_pair', z: 56, left: sub(5), right: add(2) },
      { type: 'weapon_target', z: 72, x: -2, hp: 170, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 86, x: 0, width: 2.6, subtype: 'saw' },
      { type: 'zombie_horde', z: 100, x: 1.5, count: 74, hpPerZombie: 10, moveSpeed: 4.4, mix: 'mixed' },
      { type: 'gate_pair', z: 116, left: mul(2), right: add(3) },
      { type: 'static_hazard', z: 130, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 130, x: 3, width: 1.8, subtype: 'laser' },
      {
        type: 'boss',
        z: 148,
        name: 'Gauntlet Runner',
        hp: 3750,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 166, left: sub(5), right: add(2) },
      { type: 'zombie_horde', z: 182, x: 0, count: 100, hpPerZombie: 11, moveSpeed: 5.8, mix: 'mixed' },
      { type: 'weapon_target', z: 198, x: 1.5, hp: 240, weaponId: 'laser' },
      { type: 'static_hazard', z: 212, x: -2.2, width: 2.4, subtype: 'pit' },
      { type: 'gate_pair', z: 228, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 244, x: -1, count: 90, hpPerZombie: 11, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'static_hazard', z: 258, x: 2.6, width: 2.2, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 274, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 292,
        name: 'Gauntlet Ace',
        hp: 11400,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 310, x: 0, count: 108, hpPerZombie: 11, moveSpeed: 5.8, mix: 'mixed' },
      { type: 'gate_pair', z: 326, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 340,
        name: 'Gauntlet Prime',
        hp: 26600,
        size: 3.1,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 7,
    name: 'Overlord March',
    gimmick: 'Tři heraldi + Overlord',
    length: 370,
    baseSpeed: 8.8,
    startingUnits: 10,
    startingWeapon: 'shotgun',
    theme: { sky: 0x1a1028, ground: 0x2a2438, accent: 0xcc66ff },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'weapon_target', z: 26, x: 0, hp: 160, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 42, x: 0, count: 86, hpPerZombie: 11, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 58, left: add(2), right: sub(5) },
      { type: 'static_hazard', z: 72, x: 2.8, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 86, x: -1.2, count: 78, hpPerZombie: 11, moveSpeed: 4.4, mix: 'mixed' },
      {
        type: 'boss',
        z: 104,
        name: 'Herald I',
        hp: 1900,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 122, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 138, x: -2, hp: 240, weaponId: 'laser' },
      { type: 'static_hazard', z: 152, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 152, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 168, x: 1, count: 100, hpPerZombie: 11, moveSpeed: 5.4, mix: 'mixed' },
      { type: 'gate_pair', z: 184, left: sub(5), right: add(2) },
      {
        type: 'boss',
        z: 202,
        name: 'Herald II',
        hp: 9950,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 220, x: 0, count: 94, hpPerZombie: 12, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'gate_pair', z: 236, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 250, x: 0, width: 3, subtype: 'saw' },
      { type: 'weapon_target', z: 266, x: 2, hp: 280, weaponId: 'laser' },
      { type: 'zombie_horde', z: 282, x: -1, count: 110, hpPerZombie: 12, moveSpeed: 5.6, mix: 'mixed' },
      {
        type: 'boss',
        z: 300,
        name: 'Herald III',
        hp: 10750,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 318, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 332, x: -2.4, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'zombie_horde', z: 346, x: 0, count: 116, hpPerZombie: 12, moveSpeed: 5.6, mix: 'mixed' },
      { type: 'gate_pair', z: 356, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 362,
        name: 'March Overlord',
        hp: 27500,
        size: 3.5,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 8,
    name: 'Fog Siege',
    gimmick: 'Mlha, lasery a rychlí běžci',
    length: 360,
    baseSpeed: 8.9,
    startingUnits: 10,
    startingWeapon: 'shotgun',
    theme: { sky: 0x4a5568, ground: 0x3a4450, accent: 0x88aacc },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'weapon_target', z: 26, x: -1.5, hp: 180, weaponId: 'laser' },
      { type: 'zombie_horde', z: 42, x: 0, count: 90, hpPerZombie: 11, moveSpeed: 5.8, mix: 'runners' },
      { type: 'gate_pair', z: 58, left: sub(5), right: add(2) },
      { type: 'static_hazard', z: 72, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 72, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 88, x: 1.2, count: 84, hpPerZombie: 11, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 104, left: mul(2), right: add(3) },
      {
        type: 'boss',
        z: 122,
        name: 'Fog Wraith',
        hp: 8950,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'weapon_target', z: 140, x: 2, hp: 260, weaponId: 'laser' },
      { type: 'gate_pair', z: 156, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 172, x: 0, count: 108, hpPerZombie: 12, moveSpeed: 5.6, mix: 'mixed' },
      { type: 'static_hazard', z: 188, x: 0, width: 2.8, subtype: 'saw' },
      { type: 'gate_pair', z: 204, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 222,
        name: 'Siege Hound',
        hp: 10750,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 240, x: -1, count: 100, hpPerZombie: 12, moveSpeed: 5.2, mix: 'runners' },
      { type: 'gate_pair', z: 256, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 272, x: 2.5, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 288, x: 0, count: 118, hpPerZombie: 12, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 304, left: add(1), right: sub(3) },
      { type: 'weapon_target', z: 320, x: 0, hp: 280, weaponId: 'laser' },
      {
        type: 'boss',
        z: 345,
        name: 'Fog Colossus',
        hp: 27500,
        size: 3.3,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 9,
    name: 'Iron Corridor',
    gimmick: 'Úzké stěny a tankové hordy',
    length: 370,
    baseSpeed: 8.7,
    startingUnits: 11,
    startingWeapon: 'laser',
    theme: { sky: 0x2a3038, ground: 0x4a4e55, accent: 0xffaa44 },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'static_hazard', z: 24, x: -2.6, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'zombie_horde', z: 40, x: 0, count: 80, hpPerZombie: 14, moveSpeed: 4.2, mix: 'tanks' },
      { type: 'gate_pair', z: 56, left: add(2), right: sub(5) },
      { type: 'weapon_target', z: 72, x: 2, hp: 220, weaponId: 'laser' },
      { type: 'zombie_horde', z: 88, x: 1, count: 96, hpPerZombie: 12, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 104, left: mul(2), right: add(3) },
      { type: 'static_hazard', z: 118, x: 0, width: 3, subtype: 'pit' },
      {
        type: 'boss',
        z: 136,
        name: 'Iron Knight',
        hp: 9350,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 154, left: add(1), right: div(2) },
      { type: 'zombie_horde', z: 170, x: -1.2, count: 110, hpPerZombie: 13, moveSpeed: 4.8, mix: 'tanks' },
      { type: 'static_hazard', z: 186, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 186, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'gate_pair', z: 202, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 220,
        name: 'Corridor Warden',
        hp: 11000,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'zombie_horde', z: 238, x: 0, count: 104, hpPerZombie: 13, moveSpeed: 5.4, mix: 'mixed' },
      { type: 'gate_pair', z: 254, left: sub(5), right: add(2) },
      { type: 'weapon_target', z: 270, x: -2, hp: 300, weaponId: 'laser' },
      { type: 'zombie_horde', z: 286, x: 1.5, count: 120, hpPerZombie: 13, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 302, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 318, x: 2.4, width: 2.4, subtype: 'saw' },
      { type: 'zombie_horde', z: 334, x: 0, count: 112, hpPerZombie: 14, moveSpeed: 5.0, mix: 'tanks' },
      { type: 'gate_pair', z: 348, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 360,
        name: 'Iron Behemoth',
        hp: 30150,
        size: 3.5,
        rewardWeapon: 'laser',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 10,
    name: 'Last Stand',
    gimmick: 'Finále: vlny + dvojboss',
    length: 390,
    baseSpeed: 9.0,
    startingUnits: 12,
    startingWeapon: 'laser',
    theme: { sky: 0x201018, ground: 0x2a1820, accent: 0xff4466 },
    entities: [
      { type: 'gate_pair', z: 12, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 28, x: 0, count: 96, hpPerZombie: 12, moveSpeed: 5.6, mix: 'runners' },
      { type: 'gate_pair', z: 44, left: add(2), right: sub(5) },
      { type: 'weapon_target', z: 60, x: 0, hp: 240, weaponId: 'laser' },
      { type: 'static_hazard', z: 74, x: -2.8, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 90, x: 1, count: 100, hpPerZombie: 12, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 106, left: mul(2), right: add(3) },
      {
        type: 'boss',
        z: 124,
        name: 'Vanguard',
        hp: 9750,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 142, left: add(1), right: div(2) },
      { type: 'zombie_horde', z: 158, x: 0, count: 114, hpPerZombie: 13, moveSpeed: 5.6, mix: 'mixed' },
      { type: 'static_hazard', z: 174, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 174, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'gate_pair', z: 190, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 208,
        name: 'Warlord',
        hp: 11400,
        size: 2.5,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 226, x: -1, count: 108, hpPerZombie: 13, moveSpeed: 5.4, mix: 'tanks' },
      { type: 'gate_pair', z: 242, left: sub(5), right: add(2) },
      { type: 'weapon_target', z: 258, x: 2, hp: 320, weaponId: 'laser' },
      { type: 'zombie_horde', z: 274, x: 0, count: 122, hpPerZombie: 13, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 290, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 306, x: 0, width: 3, subtype: 'saw' },
      {
        type: 'boss',
        z: 324,
        name: 'Doom Herald',
        hp: 13200,
        size: 2.7,
        mini: true,
        attack: 'slam',
      },
      { type: 'zombie_horde', z: 342, x: 0, count: 128, hpPerZombie: 14, moveSpeed: 5.8, mix: 'mixed' },
      { type: 'gate_pair', z: 356, left: add(2), right: div(2) },
      { type: 'gate_pair', z: 368, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 380,
        name: 'Apocalypse King',
        hp: 32800,
        size: 3.7,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
];

export function getLevel(id: number): LevelDef {
  return LEVELS.find((l) => l.levelId === id) ?? LEVELS[0];
}

export function gateShootDefaults(side: GateSide): {
  shootGain: number;
  maxValue: number;
  shootable: boolean;
} {
  const shootable = side.shootable ?? true;
  if (side.op === 'multiply') {
    return {
      shootGain: side.shootGain ?? 0.05,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'subtract') {
    return {
      shootGain: side.shootGain ?? 1,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'divide') {
    return { shootGain: side.shootGain ?? 0.25, maxValue: 1, shootable: true };
  }
  return {
    shootGain: side.shootGain ?? 1,
    maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
    shootable,
  };
}
