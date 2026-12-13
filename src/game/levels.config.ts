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
 * Simulate optimal vs sloppy (gate choice + short-approach shoot buffs + melt).
 * Pass criteria (authoring targets, not runtime clamps):
 *  - optimal wins; peak army in a modest natural band (alert if ≥ ~56)
 *  - sloppy loses or finishes much weaker (skill gap)
 *  - boss TTK with soak + close engage: mini ~3–6s, final ~5–11s
 *  - dense gaps (~6.5z), low base gate values, low shootGain, heavy late hordes
 *
 * Gates uncapped when shot — short approach + tiny gain keep peaks natural.
 */

function add(v: number, gain = 0.1): GateSide {
  return { op: 'add', value: v, shootGain: gain, shootable: true };
}
function mul(v: number, gain = 0.005): GateSide {
  return { op: 'multiply', value: v, shootGain: gain, shootable: true };
}
function sub(v: number, gain = 0.3): GateSide {
  return { op: 'subtract', value: v, shootGain: gain, shootable: true };
}
function div(v: number): GateSide {
  return { op: 'divide', value: v, shootGain: 0.06, shootable: true };
}

export const LEVELS: LevelDef[] = [
  {
    levelId: 1,
    name: 'Boot Camp',
    gimmick: 'Tutorial: střílej brány a bedny',
    length: 113,
    baseSpeed: 9.2,
    startingUnits: 5,
    startingWeapon: 'pistol',
    theme: { sky: 0x87b8e8, ground: 0x6b8f4e, accent: 0x3d6bb3 },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(1), right: add(2) },
      { type: 'gate_pair', z: 14.5, left: mul(2), right: add(2) },
      { type: 'weapon_target', z: 21.0, x: 0, hp: 66, weaponId: 'smg' },
      { type: 'zombie_horde', z: 27.5, x: 0, count: 58, hpPerZombie: 8, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 34.0, left: add(1), right: sub(4) },
      { type: 'static_hazard', z: 40.5, x: -3, width: 2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 47.0, x: 1.2, count: 100, hpPerZombie: 8, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 53.5, left: add(1), right: sub(3) },
      { type: 'weapon_target', z: 60.0, x: -2, hp: 108, weaponId: 'smg' },
      { type: 'static_hazard', z: 66.5, x: 2.8, width: 2.2, subtype: 'saw' },
      {
        type: 'boss',
        z: 73.0,
        name: 'Trainee Captain',
        hp: 1000,
        size: 1.8,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 79.5, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 86.0, x: 0, count: 114, hpPerZombie: 9, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 92.5, left: add(1), right: div(2) },
      {
        type: 'boss',
        z: 99.0,
        name: 'Drill Sergeant',
        hp: 2500,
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
    length: 133,
    baseSpeed: 9.4,
    startingUnits: 6,
    startingWeapon: 'pistol',
    theme: { sky: 0xe8c48a, ground: 0xb8956a, accent: 0xc45c2a },
    entities: [
      { type: 'gate_pair', z: 8.0, left: mul(2), right: add(2) },
      { type: 'static_hazard', z: 14.5, x: 2.6, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'weapon_target', z: 21.0, x: -2, hp: 96, weaponId: 'smg' },
      { type: 'zombie_horde', z: 27.5, x: 0, count: 74, hpPerZombie: 9, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 34.0, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 40.5, x: -2.5, width: 2.6, subtype: 'saw' },
      { type: 'zombie_horde', z: 47.0, x: 1, count: 88, hpPerZombie: 9, moveSpeed: 5.9, mix: 'mixed' },
      { type: 'gate_pair', z: 53.5, left: add(1), right: sub(4) },
      { type: 'weapon_target', z: 60.0, x: 2, hp: 169, weaponId: 'assault_rifle' },
      { type: 'static_hazard', z: 66.5, x: 0, width: 2.8, subtype: 'pit' },
      { type: 'zombie_horde', z: 73.0, x: -1.2, count: 124, hpPerZombie: 10, moveSpeed: 4.7, mix: 'mixed' },
      {
        type: 'boss',
        z: 79.5,
        name: 'Canyon Scout',
        hp: 1250,
        size: 2.0,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 86.0, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 92.5, x: 3, width: 2, subtype: 'spikes' },
      { type: 'static_hazard', z: 92.5, x: -3, width: 2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 99.0, x: 0, count: 154, hpPerZombie: 10, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'gate_pair', z: 105.5, left: add(1), right: add(2) },
      { type: 'weapon_target', z: 112.0, x: 0, hp: 193, weaponId: 'assault_rifle' },
      {
        type: 'boss',
        z: 118.5,
        name: 'Canyon Brute',
        hp: 3200,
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
    length: 133,
    baseSpeed: 9.6,
    startingUnits: 7,
    startingWeapon: 'smg',
    theme: { sky: 0x1a1f3a, ground: 0x2a3348, accent: 0x5b7cfa },
    entities: [
      { type: 'gate_pair', z: 8.0, left: mul(2), right: add(2) },
      { type: 'static_hazard', z: 14.5, x: -3.1, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 14.5, x: 3.1, width: 1.8, subtype: 'laser' },
      { type: 'weapon_target', z: 21.0, x: 0, hp: 133, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 27.5, x: 0, count: 88, hpPerZombie: 10, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 34.0, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 40.5, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'zombie_horde', z: 47.0, x: 1.5, count: 78, hpPerZombie: 10, moveSpeed: 4.5, mix: 'mixed' },
      { type: 'gate_pair', z: 53.5, left: add(1), right: sub(4) },
      { type: 'weapon_target', z: 60.0, x: -2, hp: 217, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 66.5,
        name: 'Night Lieutenant',
        hp: 1300,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 73.0, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 79.5, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 79.5, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 86.0, x: -1, count: 168, hpPerZombie: 10, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'gate_pair', z: 92.5, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 99.0, x: 1.2, count: 142, hpPerZombie: 11, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'static_hazard', z: 105.5, x: 2, width: 2.6, subtype: 'spikes' },
      { type: 'gate_pair', z: 112.0, left: add(1), right: div(2) },
      {
        type: 'boss',
        z: 118.5,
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
    length: 146,
    baseSpeed: 9.7,
    startingUnits: 8,
    startingWeapon: 'smg',
    theme: { sky: 0x6a9bb8, ground: 0x5a6470, accent: 0xd4a017 },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(1), right: add(2) },
      { type: 'weapon_target', z: 14.5, x: 2, hp: 145, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 21.0, x: 0, count: 100, hpPerZombie: 10, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'static_hazard', z: 27.5, x: -2.4, width: 2.6, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 34.0, left: mul(2), right: add(2) },
      { type: 'zombie_horde', z: 40.5, x: -1.2, count: 116, hpPerZombie: 11, moveSpeed: 5.8, mix: 'mixed' },
      { type: 'weapon_target', z: 47.0, x: 0, hp: 242, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 53.5, x: 2.8, width: 2.2, subtype: 'pit' },
      { type: 'gate_pair', z: 60.0, left: add(1), right: sub(4) },
      { type: 'zombie_horde', z: 66.5, x: 1, count: 154, hpPerZombie: 11, moveSpeed: 4.7, mix: 'mixed' },
      {
        type: 'boss',
        z: 73.0,
        name: 'Bridge Warden',
        hp: 1750,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 79.5, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 86.0, x: 0, width: 3, subtype: 'saw' },
      { type: 'zombie_horde', z: 92.5, x: 0, count: 190, hpPerZombie: 11, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'weapon_target', z: 99.0, x: -2, hp: 266, weaponId: 'shotgun' },
      { type: 'gate_pair', z: 105.5, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 112.0, x: 1.5, count: 168, hpPerZombie: 12, moveSpeed: 4.9, mix: 'mixed' },
      { type: 'static_hazard', z: 118.5, x: -3, width: 2, subtype: 'spikes' },
      { type: 'gate_pair', z: 125.0, left: add(1), right: div(2) },
      {
        type: 'boss',
        z: 131.5,
        name: 'Bridge Titan',
        hp: 4400,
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
    length: 146,
    baseSpeed: 9.8,
    startingUnits: 9,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x4a2030, ground: 0x3a3038, accent: 0xff3344 },
    entities: [
      { type: 'gate_pair', z: 8.0, left: mul(2), right: add(2) },
      { type: 'static_hazard', z: 14.5, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'weapon_target', z: 21.0, x: -2, hp: 181, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 27.5, x: 0, count: 116, hpPerZombie: 11, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 34.0, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 40.5, x: -3.1, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 40.5, x: 3.1, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 47.0, x: 1.2, count: 100, hpPerZombie: 11, moveSpeed: 4.7, mix: 'mixed' },
      {
        type: 'boss',
        z: 53.5,
        name: 'Breach Enforcer',
        hp: 1450,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'weapon_target', z: 60.0, x: 0, hp: 290, weaponId: 'laser' },
      { type: 'gate_pair', z: 66.5, left: add(1), right: sub(4) },
      { type: 'zombie_horde', z: 73.0, x: -1, count: 204, hpPerZombie: 12, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'static_hazard', z: 79.5, x: 2.2, width: 2.8, subtype: 'spikes' },
      { type: 'gate_pair', z: 86.0, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 92.5,
        name: 'Breach Captain',
        hp: 4050,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 99.0, x: 0, count: 188, hpPerZombie: 12, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 105.5, left: add(1), right: add(2) },
      { type: 'weapon_target', z: 112.0, x: 2, hp: 314, weaponId: 'laser' },
      { type: 'static_hazard', z: 118.5, x: -2.5, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 125.0, left: add(1), right: div(2) },
      {
        type: 'boss',
        z: 131.5,
        name: 'Breach Overlord',
        hp: 9500,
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
    length: 159,
    baseSpeed: 10.4,
    startingUnits: 9,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x2a4a3a, ground: 0x3d5548, accent: 0x44ffaa },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 14.5, x: 2.5, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 21.0, x: 0, count: 110, hpPerZombie: 11, moveSpeed: 6.0, mix: 'runners' },
      { type: 'gate_pair', z: 27.5, left: mul(2), right: add(2) },
      { type: 'weapon_target', z: 34.0, x: -2, hp: 205, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 40.5, x: 0, width: 2.6, subtype: 'saw' },
      { type: 'zombie_horde', z: 47.0, x: 1.5, count: 98, hpPerZombie: 11, moveSpeed: 4.9, mix: 'mixed' },
      { type: 'gate_pair', z: 53.5, left: add(1), right: sub(4) },
      { type: 'static_hazard', z: 60.0, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 60.0, x: 3, width: 1.8, subtype: 'laser' },
      {
        type: 'boss',
        z: 66.5,
        name: 'Gauntlet Runner',
        hp: 1850,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 73.0, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 79.5, x: 0, count: 198, hpPerZombie: 12, moveSpeed: 6.2, mix: 'mixed' },
      { type: 'weapon_target', z: 86.0, x: 1.5, hp: 290, weaponId: 'laser' },
      { type: 'static_hazard', z: 92.5, x: -2.2, width: 2.4, subtype: 'pit' },
      { type: 'gate_pair', z: 99.0, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 105.5, x: -1, count: 180, hpPerZombie: 12, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'static_hazard', z: 112.0, x: 2.6, width: 2.2, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 118.5, left: add(1), right: div(2) },
      {
        type: 'boss',
        z: 125.0,
        name: 'Gauntlet Ace',
        hp: 5600,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 131.5, x: 0, count: 216, hpPerZombie: 12, moveSpeed: 6.2, mix: 'mixed' },
      { type: 'gate_pair', z: 138.0, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 144.5,
        name: 'Gauntlet Prime',
        hp: 11300,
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
    length: 172,
    baseSpeed: 10.1,
    startingUnits: 10,
    startingWeapon: 'shotgun',
    theme: { sky: 0x1a1028, ground: 0x2a2438, accent: 0xcc66ff },
    entities: [
      { type: 'gate_pair', z: 8.0, left: mul(2), right: add(2) },
      { type: 'weapon_target', z: 14.5, x: 0, hp: 193, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 21.0, x: 0, count: 116, hpPerZombie: 12, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 27.5, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 34.0, x: 2.8, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 40.5, x: -1.2, count: 106, hpPerZombie: 12, moveSpeed: 4.9, mix: 'mixed' },
      {
        type: 'boss',
        z: 47.0,
        name: 'Herald I',
        hp: 1550,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 53.5, left: add(1), right: sub(4) },
      { type: 'weapon_target', z: 60.0, x: -2, hp: 290, weaponId: 'laser' },
      { type: 'static_hazard', z: 66.5, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 66.5, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 73.0, x: 1, count: 136, hpPerZombie: 12, moveSpeed: 5.9, mix: 'mixed' },
      { type: 'gate_pair', z: 79.5, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 86.0,
        name: 'Herald II',
        hp: 4350,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 92.5, x: 0, count: 192, hpPerZombie: 13, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 99.0, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 105.5, x: 0, width: 3, subtype: 'saw' },
      { type: 'weapon_target', z: 112.0, x: 2, hp: 338, weaponId: 'laser' },
      { type: 'zombie_horde', z: 118.5, x: -1, count: 224, hpPerZombie: 13, moveSpeed: 6.0, mix: 'mixed' },
      {
        type: 'boss',
        z: 125.0,
        name: 'Herald III',
        hp: 4900,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 131.5, left: add(1), right: div(2) },
      { type: 'static_hazard', z: 138.0, x: -2.4, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'zombie_horde', z: 144.5, x: 0, count: 238, hpPerZombie: 13, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'gate_pair', z: 151.0, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 157.5,
        name: 'March Overlord',
        hp: 10800,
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
    length: 152,
    baseSpeed: 10.2,
    startingUnits: 10,
    startingWeapon: 'shotgun',
    theme: { sky: 0x4a5568, ground: 0x3a4450, accent: 0x88aacc },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(1), right: add(2) },
      { type: 'weapon_target', z: 14.5, x: -1.5, hp: 217, weaponId: 'laser' },
      { type: 'zombie_horde', z: 21.0, x: 0, count: 126, hpPerZombie: 12, moveSpeed: 6.2, mix: 'runners' },
      { type: 'gate_pair', z: 27.5, left: mul(2), right: add(2) },
      { type: 'static_hazard', z: 34.0, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 34.0, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'zombie_horde', z: 40.5, x: 1.2, count: 116, hpPerZombie: 12, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 47.0, left: add(1), right: sub(4) },
      {
        type: 'boss',
        z: 53.5,
        name: 'Fog Wraith',
        hp: 4500,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'weapon_target', z: 60.0, x: 2, hp: 314, weaponId: 'laser' },
      { type: 'gate_pair', z: 66.5, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 73.0, x: 0, count: 224, hpPerZombie: 13, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'static_hazard', z: 79.5, x: 0, width: 2.8, subtype: 'saw' },
      { type: 'gate_pair', z: 86.0, left: add(1), right: add(2) },
      {
        type: 'boss',
        z: 92.5,
        name: 'Siege Hound',
        hp: 5500,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 99.0, x: -1, count: 208, hpPerZombie: 13, moveSpeed: 5.7, mix: 'runners' },
      { type: 'gate_pair', z: 105.5, left: add(1), right: div(2) },
      { type: 'static_hazard', z: 112.0, x: 2.5, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 118.5, x: 0, count: 246, hpPerZombie: 13, moveSpeed: 6.2, mix: 'mixed' },
      { type: 'gate_pair', z: 125.0, left: add(1), right: sub(3) },
      { type: 'weapon_target', z: 131.5, x: 0, hp: 338, weaponId: 'laser' },
      {
        type: 'boss',
        z: 138.0,
        name: 'Fog Colossus',
        hp: 11850,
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
    length: 165,
    baseSpeed: 9.9,
    startingUnits: 11,
    startingWeapon: 'laser',
    theme: { sky: 0x2a3038, ground: 0x4a4e55, accent: 0xffaa44 },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(1), right: add(2) },
      { type: 'static_hazard', z: 14.5, x: -2.6, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'zombie_horde', z: 21.0, x: 0, count: 114, hpPerZombie: 15, moveSpeed: 4.7, mix: 'tanks' },
      { type: 'gate_pair', z: 27.5, left: mul(2), right: add(2) },
      { type: 'weapon_target', z: 34.0, x: 2, hp: 266, weaponId: 'laser' },
      { type: 'zombie_horde', z: 40.5, x: 1, count: 136, hpPerZombie: 13, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 47.0, left: add(1), right: sub(4) },
      { type: 'static_hazard', z: 53.5, x: 0, width: 3, subtype: 'pit' },
      {
        type: 'boss',
        z: 60.0,
        name: 'Iron Knight',
        hp: 4800,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 66.5, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 73.0, x: -1.2, count: 156, hpPerZombie: 14, moveSpeed: 5.2, mix: 'tanks' },
      { type: 'static_hazard', z: 79.5, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 79.5, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'gate_pair', z: 86.0, left: add(1), right: add(2) },
      {
        type: 'boss',
        z: 92.5,
        name: 'Corridor Warden',
        hp: 5750,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'zombie_horde', z: 99.0, x: 0, count: 220, hpPerZombie: 14, moveSpeed: 5.9, mix: 'mixed' },
      { type: 'gate_pair', z: 105.5, left: add(1), right: div(2) },
      { type: 'weapon_target', z: 112.0, x: -2, hp: 363, weaponId: 'laser' },
      { type: 'zombie_horde', z: 118.5, x: 1.5, count: 254, hpPerZombie: 14, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'gate_pair', z: 125.0, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 131.5, x: 2.4, width: 2.4, subtype: 'saw' },
      { type: 'zombie_horde', z: 138.0, x: 0, count: 238, hpPerZombie: 15, moveSpeed: 5.5, mix: 'tanks' },
      { type: 'gate_pair', z: 144.5, left: add(1), right: add(2) },
      {
        type: 'boss',
        z: 151.0,
        name: 'Iron Behemoth',
        hp: 13450,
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
    length: 172,
    baseSpeed: 10.2,
    startingUnits: 12,
    startingWeapon: 'laser',
    theme: { sky: 0x201018, ground: 0x2a1820, accent: 0xff4466 },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(1), right: add(2) },
      { type: 'zombie_horde', z: 14.5, x: 0, count: 138, hpPerZombie: 13, moveSpeed: 6.0, mix: 'runners' },
      { type: 'gate_pair', z: 21.0, left: mul(2), right: add(2) },
      { type: 'weapon_target', z: 27.5, x: 0, hp: 290, weaponId: 'laser' },
      { type: 'static_hazard', z: 34.0, x: -2.8, width: 2.2, subtype: 'spikes' },
      { type: 'zombie_horde', z: 40.5, x: 1, count: 144, hpPerZombie: 13, moveSpeed: 5.7, mix: 'mixed' },
      { type: 'gate_pair', z: 47.0, left: add(1), right: sub(4) },
      {
        type: 'boss',
        z: 53.5,
        name: 'Vanguard',
        hp: 5050,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 60.0, left: add(1), right: sub(3) },
      { type: 'zombie_horde', z: 66.5, x: 0, count: 166, hpPerZombie: 14, moveSpeed: 6.0, mix: 'mixed' },
      { type: 'static_hazard', z: 73.0, x: -3, width: 1.8, subtype: 'laser' },
      { type: 'static_hazard', z: 73.0, x: 3, width: 1.8, subtype: 'laser' },
      { type: 'gate_pair', z: 79.5, left: add(1), right: sub(3) },
      {
        type: 'boss',
        z: 86.0,
        name: 'Warlord',
        hp: 5900,
        size: 2.5,
        mini: true,
        attack: 'barrel',
      },
      { type: 'zombie_horde', z: 92.5, x: -1, count: 236, hpPerZombie: 14, moveSpeed: 5.9, mix: 'tanks' },
      { type: 'gate_pair', z: 99.0, left: add(1), right: div(2) },
      { type: 'weapon_target', z: 105.5, x: 2, hp: 387, weaponId: 'laser' },
      { type: 'zombie_horde', z: 112.0, x: 0, count: 266, hpPerZombie: 14, moveSpeed: 6.2, mix: 'mixed' },
      { type: 'gate_pair', z: 118.5, left: add(1), right: sub(3) },
      { type: 'static_hazard', z: 125.0, x: 0, width: 3, subtype: 'saw' },
      {
        type: 'boss',
        z: 131.5,
        name: 'Doom Herald',
        hp: 6750,
        size: 2.7,
        mini: true,
        attack: 'slam',
      },
      { type: 'zombie_horde', z: 138.0, x: 0, count: 278, hpPerZombie: 15, moveSpeed: 6.2, mix: 'mixed' },
      { type: 'gate_pair', z: 144.5, left: add(1), right: sub(3) },
      { type: 'gate_pair', z: 151.0, left: add(1), right: div(2) },
      {
        type: 'boss',
        z: 157.5,
        name: 'Apocalypse King',
        hp: 14200,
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
      shootGain: side.shootGain ?? 0.005,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'subtract') {
    return {
      shootGain: side.shootGain ?? 0.3,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'divide') {
    return { shootGain: side.shootGain ?? 0.06, maxValue: 1, shootable: true };
  }
  return {
    shootGain: side.shootGain ?? 0.1,
    maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
    shootable,
  };
}
