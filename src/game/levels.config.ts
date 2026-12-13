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
/**
 * Expected Human Path (EHP) — difficulty method
 * ---------------------------------------------
 * Simulates three play styles against Simulation combat fidelity:
 *  - careless: worse gates, little aiming, walks into hazards → should lose
 *  - casual:   mostly better gates, ~50% approach aiming, dodges → should win
 *  - focused:  strong aiming → wins; peak stays natural (authoring alert)
 *
 * Combat model (matches Simulation.ts):
 *  - Horde engage 12z; zombies rush (speed×1.35); contact is 1 zombie : 1 soldier
 *  - Boss engage + soak factor; contact chips while TTK elapses
 *  - Gate hits from a front-rank subset only (not full army fire rate)
 *
 * Layout levers (no army/gate runtime caps):
 *  - gaps ~9–10.5z, early packs light, ≤1×2 per level, modest shootGain
 */

function add(v: number, gain = 0.15): GateSide {
  return { op: 'add', value: v, shootGain: gain, shootable: true };
}
function mul(v: number, gain = 0.008): GateSide {
  return { op: 'multiply', value: v, shootGain: gain, shootable: true };
}
function sub(v: number, gain = 0.32): GateSide {
  return { op: 'subtract', value: v, shootGain: gain, shootable: true };
}
function div(v: number): GateSide {
  return { op: 'divide', value: v, shootGain: 0.07, shootable: true };
}

export const LEVELS: LevelDef[] = [
  {
    levelId: 1,
    name: 'Boot Camp',
    gimmick: 'Tutorial: střílej brány a bedny',
    length: 171,
    baseSpeed: 8.8,
    startingUnits: 8,
    startingWeapon: 'pistol',
    theme: { sky: 0x87b8e8, ground: 0x6b8f4e, accent: 0x3d6bb3 },
    entities: [
      { type: 'gate_pair', z: 8.4, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 18.9, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 29.4, x: 0, hp: 340, weaponId: 'smg' },
      { type: 'zombie_horde', z: 39.9, x: -1.0, count: 16, hpPerZombie: 7, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'gate_pair', z: 50.4, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 60.9, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.4, x: -1.0, count: 27, hpPerZombie: 7, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'weapon_target', z: 81.9, x: 2, hp: 725, weaponId: 'smg' },
      {
        type: 'boss',
        z: 92.4,
        name: 'Trainee Captain',
        hp: 950,
        size: 1.8,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 102.9, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 113.4, x: 0.0, count: 27, hpPerZombie: 7, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'static_hazard', z: 123.9, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 134.4, x: -1.0, count: 45, hpPerZombie: 7, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'gate_pair', z: 144.9, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 155.4,
        name: 'Drill Sergeant',
        hp: 1800,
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
    length: 166,
    baseSpeed: 9.0,
    startingUnits: 9,
    startingWeapon: 'pistol',
    theme: { sky: 0xe8c48a, ground: 0xb8956a, accent: 0xc45c2a },
    entities: [
      { type: 'gate_pair', z: 8.2, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 18.4, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 28.6, x: 0, hp: 370, weaponId: 'smg' },
      { type: 'zombie_horde', z: 38.8, x: -1.0, count: 18, hpPerZombie: 8, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'gate_pair', z: 49.0, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 59.2, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 69.4, x: -1.0, count: 30, hpPerZombie: 8, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'weapon_target', z: 79.6, x: 2, hp: 785, weaponId: 'assault_rifle' },
      {
        type: 'boss',
        z: 89.8,
        name: 'Canyon Scout',
        hp: 1650,
        size: 2.0,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 100.0, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 110.2, x: 0.0, count: 30, hpPerZombie: 8, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'static_hazard', z: 120.4, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 130.6, x: -1.0, count: 50, hpPerZombie: 8, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 140.8, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 151.0,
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
    length: 163,
    baseSpeed: 9.1,
    startingUnits: 10,
    startingWeapon: 'smg',
    theme: { sky: 0x1a2238, ground: 0x2a3550, accent: 0x6a8cff },
    entities: [
      { type: 'gate_pair', z: 8.0, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 18.0, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 28.0, x: 0, hp: 815, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 38.0, x: -1.0, count: 20, hpPerZombie: 8, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'gate_pair', z: 48.0, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 58.0, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 68.0, x: -1.0, count: 33, hpPerZombie: 8, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'weapon_target', z: 78.0, x: 2, hp: 1425, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 88.0,
        name: 'Night Stalker',
        hp: 1750,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 98.0, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 108.0, x: 0.0, count: 33, hpPerZombie: 8, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'static_hazard', z: 118.0, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 128.0, x: -1.0, count: 55, hpPerZombie: 8, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 138.0, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 148.0,
        name: 'Raid Overlord',
        hp: 3050,
        size: 2.7,
        rewardWeapon: 'shotgun',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 4,
    name: 'Bridge War',
    gimmick: 'Úzký most a tanky',
    length: 160,
    baseSpeed: 9.2,
    startingUnits: 10,
    startingWeapon: 'smg',
    theme: { sky: 0x6a90b8, ground: 0x4a6070, accent: 0xff8844 },
    entities: [
      { type: 'gate_pair', z: 7.8, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 17.6, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 27.4, x: 0, hp: 815, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 37.2, x: -1.0, count: 22, hpPerZombie: 9, moveSpeed: 4.9, mix: 'mixed' },
      { type: 'gate_pair', z: 47.0, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 56.8, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 66.6, x: -1.0, count: 36, hpPerZombie: 9, moveSpeed: 4.9, mix: 'mixed' },
      { type: 'weapon_target', z: 76.4, x: 2, hp: 1425, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 86.2,
        name: 'Bridge Guard',
        hp: 1750,
        size: 2.1,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 96.0, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 105.8, x: 0.0, count: 36, hpPerZombie: 9, moveSpeed: 4.9, mix: 'mixed' },
      { type: 'static_hazard', z: 115.6, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 125.4, x: -1.0, count: 60, hpPerZombie: 9, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 135.2, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 145.0,
        name: 'Span Titan',
        hp: 3050,
        size: 2.8,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 5,
    name: 'Final Breach',
    gimmick: 'Průlom — dvojboss',
    length: 195,
    baseSpeed: 9.3,
    startingUnits: 11,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x402028, ground: 0x5a3038, accent: 0xff5566 },
    entities: [
      { type: 'gate_pair', z: 7.7, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 17.3, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 26.9, x: 0, hp: 1330, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 36.5, x: -1.0, count: 24, hpPerZombie: 9, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'gate_pair', z: 46.1, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 55.7, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 65.3, x: -1.0, count: 39, hpPerZombie: 9, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'weapon_target', z: 74.9, x: 2, hp: 1345, weaponId: 'laser' },
      {
        type: 'boss',
        z: 84.5,
        name: 'Breach Warden',
        hp: 3950,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 94.1, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 103.7, x: 0.0, count: 39, hpPerZombie: 9, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'static_hazard', z: 113.3, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 122.9, x: -2, hp: 2645, weaponId: 'laser' },
      {
        type: 'boss',
        z: 132.5,
        name: 'Gate Keeper',
        hp: 3450,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 142.1, left: add(2), right: div(2) },
      { type: 'zombie_horde', z: 151.7, x: -1.0, count: 39, hpPerZombie: 9, moveSpeed: 5.0, mix: 'mixed' },
      { type: 'zombie_horde', z: 161.3, x: 0.0, count: 65, hpPerZombie: 9, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 170.9, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 180.5,
        name: 'Breach Colossus',
        hp: 6600,
        size: 3.0,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 6,
    name: 'Speed Gauntlet',
    gimmick: 'Rychlý sprint a pastě',
    length: 191,
    baseSpeed: 9.5,
    startingUnits: 11,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x203040, ground: 0x3a4a55, accent: 0x44ffaa },
    entities: [
      { type: 'gate_pair', z: 7.5, left: add(2), right: add(4) },
      { type: 'gate_pair', z: 16.9, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 26.3, x: 0, hp: 1425, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 35.7, x: -1.0, count: 26, hpPerZombie: 10, moveSpeed: 5.1, mix: 'mixed' },
      { type: 'gate_pair', z: 45.1, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 54.5, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 63.9, x: -1.0, count: 42, hpPerZombie: 10, moveSpeed: 5.1, mix: 'mixed' },
      { type: 'weapon_target', z: 73.3, x: 2, hp: 1435, weaponId: 'laser' },
      {
        type: 'boss',
        z: 82.7,
        name: 'Sprinter',
        hp: 4250,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 92.1, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 101.5, x: 0.0, count: 42, hpPerZombie: 10, moveSpeed: 5.1, mix: 'mixed' },
      { type: 'static_hazard', z: 110.9, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 120.3, x: -2, hp: 2745, weaponId: 'laser' },
      {
        type: 'boss',
        z: 129.7,
        name: 'Gauntlet Ace',
        hp: 3550,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 139.1, left: add(2), right: div(2) },
      { type: 'zombie_horde', z: 148.5, x: -1.0, count: 42, hpPerZombie: 10, moveSpeed: 5.1, mix: 'mixed' },
      { type: 'zombie_horde', z: 157.9, x: 0.0, count: 70, hpPerZombie: 10, moveSpeed: 5.3, mix: 'mixed' },
      { type: 'gate_pair', z: 167.3, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 176.7,
        name: 'Velocity King',
        hp: 6850,
        size: 3.1,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 7,
    name: 'Overlord March',
    gimmick: 'Pochod overlordů',
    length: 233,
    baseSpeed: 9.4,
    startingUnits: 12,
    startingWeapon: 'shotgun',
    theme: { sky: 0x302848, ground: 0x3a3055, accent: 0xcc66ff },
    entities: [
      { type: 'gate_pair', z: 7.4, left: add(2), right: add(4) },
      { type: 'gate_pair', z: 16.6, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.8, x: 0, hp: 1435, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 35.0, x: -1.0, count: 28, hpPerZombie: 10, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 44.2, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 53.4, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 62.6, x: -1.0, count: 45, hpPerZombie: 10, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'weapon_target', z: 71.8, x: 2, hp: 1525, weaponId: 'laser' },
      {
        type: 'boss',
        z: 81.0,
        name: 'Marcher',
        hp: 4500,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 90.2, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 99.4, x: 0.0, count: 45, hpPerZombie: 10, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'static_hazard', z: 108.6, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 117.8, x: -2, hp: 2845, weaponId: 'laser' },
      {
        type: 'boss',
        z: 127.0,
        name: 'Lieutenant',
        hp: 3700,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 136.2, left: add(2), right: div(2) },
      { type: 'zombie_horde', z: 145.4, x: -1.0, count: 45, hpPerZombie: 10, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'gate_pair', z: 154.6, left: add(2), right: add(3) },
      { type: 'weapon_target', z: 163.8, x: 0, hp: 2845, weaponId: 'laser' },
      {
        type: 'boss',
        z: 173.0,
        name: 'Captain',
        hp: 3700,
        size: 2.4,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 182.2, left: add(2), right: sub(4) },
      { type: 'zombie_horde', z: 191.4, x: 1.0, count: 45, hpPerZombie: 10, moveSpeed: 5.2, mix: 'mixed' },
      { type: 'zombie_horde', z: 200.6, x: -1.0, count: 75, hpPerZombie: 10, moveSpeed: 5.5, mix: 'mixed' },
      { type: 'gate_pair', z: 209.8, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 219.0,
        name: 'Overlord',
        hp: 6850,
        size: 3.2,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 8,
    name: 'Fog Siege',
    gimmick: 'Mlha a obléhání',
    length: 196,
    baseSpeed: 9.4,
    startingUnits: 12,
    startingWeapon: 'shotgun',
    theme: { sky: 0x283038, ground: 0x3a454e, accent: 0x88aacc },
    entities: [
      { type: 'gate_pair', z: 7.4, left: add(2), right: add(4) },
      { type: 'gate_pair', z: 16.6, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.8, x: 0, hp: 1435, weaponId: 'laser' },
      { type: 'zombie_horde', z: 35.0, x: -1.0, count: 30, hpPerZombie: 11, moveSpeed: 5.3, mix: 'tanks' },
      { type: 'gate_pair', z: 44.2, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 53.4, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 62.6, x: -1.0, count: 48, hpPerZombie: 11, moveSpeed: 5.3, mix: 'runners' },
      { type: 'weapon_target', z: 71.8, x: 2, hp: 3555, weaponId: 'laser' },
      {
        type: 'boss',
        z: 81.0,
        name: 'Fog Fiend',
        hp: 4600,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 90.2, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 99.4, x: 0.0, count: 48, hpPerZombie: 11, moveSpeed: 5.3, mix: 'runners' },
      { type: 'static_hazard', z: 108.6, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 117.8, x: -2, hp: 2950, weaponId: 'laser' },
      {
        type: 'boss',
        z: 127.0,
        name: 'Siege Engine',
        hp: 3850,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 136.2, left: add(2), right: div(2) },
      { type: 'zombie_horde', z: 145.4, x: -1.0, count: 48, hpPerZombie: 11, moveSpeed: 5.3, mix: 'tanks' },
      { type: 'gate_pair', z: 154.6, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 163.8, x: 1.0, count: 80, hpPerZombie: 11, moveSpeed: 5.5, mix: 'tanks' },
      { type: 'gate_pair', z: 173.0, left: add(2), right: sub(5) },
      {
        type: 'boss',
        z: 182.2,
        name: 'Mist Tyrant',
        hp: 8150,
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
    length: 192,
    baseSpeed: 9.2,
    startingUnits: 13,
    startingWeapon: 'laser',
    theme: { sky: 0x2a3038, ground: 0x4a4e55, accent: 0xffaa44 },
    entities: [
      { type: 'gate_pair', z: 7.2, left: add(2), right: add(4) },
      { type: 'gate_pair', z: 16.2, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.2, x: 0, hp: 3760, weaponId: 'laser' },
      { type: 'zombie_horde', z: 34.2, x: -1.0, count: 32, hpPerZombie: 11, moveSpeed: 5.4, mix: 'tanks' },
      { type: 'gate_pair', z: 43.2, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 52.2, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 61.2, x: -1.0, count: 51, hpPerZombie: 11, moveSpeed: 5.4, mix: 'runners' },
      { type: 'weapon_target', z: 70.2, x: 2, hp: 4065, weaponId: 'laser' },
      {
        type: 'boss',
        z: 79.2,
        name: 'Iron Knight',
        hp: 5300,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 88.2, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 97.2, x: 0.0, count: 51, hpPerZombie: 11, moveSpeed: 5.4, mix: 'runners' },
      { type: 'static_hazard', z: 106.2, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 115.2, x: -2, hp: 3355, weaponId: 'laser' },
      {
        type: 'boss',
        z: 124.2,
        name: 'Corridor Warden',
        hp: 4350,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 133.2, left: add(2), right: div(2) },
      { type: 'zombie_horde', z: 142.2, x: -1.0, count: 51, hpPerZombie: 11, moveSpeed: 5.4, mix: 'tanks' },
      { type: 'gate_pair', z: 151.2, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 160.2, x: 1.0, count: 85, hpPerZombie: 11, moveSpeed: 5.7, mix: 'tanks' },
      { type: 'gate_pair', z: 169.2, left: add(2), right: sub(5) },
      {
        type: 'boss',
        z: 178.2,
        name: 'Iron Behemoth',
        hp: 8900,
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
    length: 228,
    baseSpeed: 9.3,
    startingUnits: 14,
    startingWeapon: 'laser',
    theme: { sky: 0x201018, ground: 0x2a1820, accent: 0xff4466 },
    entities: [
      { type: 'gate_pair', z: 7.2, left: add(2), right: add(4) },
      { type: 'gate_pair', z: 16.2, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.2, x: 0, hp: 3965, weaponId: 'laser' },
      { type: 'zombie_horde', z: 34.2, x: -1.0, count: 34, hpPerZombie: 12, moveSpeed: 5.5, mix: 'tanks' },
      { type: 'gate_pair', z: 43.2, left: add(2), right: sub(4) },
      { type: 'static_hazard', z: 52.2, x: -3, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 61.2, x: -1.0, count: 54, hpPerZombie: 12, moveSpeed: 5.5, mix: 'runners' },
      { type: 'weapon_target', z: 70.2, x: 2, hp: 4270, weaponId: 'laser' },
      {
        type: 'boss',
        z: 79.2,
        name: 'Vanguard',
        hp: 5550,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 88.2, left: add(2), right: sub(5) },
      { type: 'zombie_horde', z: 97.2, x: 0.0, count: 54, hpPerZombie: 12, moveSpeed: 5.5, mix: 'runners' },
      { type: 'static_hazard', z: 106.2, x: 2.8, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 115.2, x: -2, hp: 3555, weaponId: 'laser' },
      {
        type: 'boss',
        z: 124.2,
        name: 'Warlord',
        hp: 4600,
        size: 2.5,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 133.2, left: add(2), right: div(2) },
      { type: 'zombie_horde', z: 142.2, x: -1.0, count: 54, hpPerZombie: 12, moveSpeed: 5.5, mix: 'tanks' },
      { type: 'gate_pair', z: 151.2, left: add(2), right: add(3) },
      { type: 'weapon_target', z: 160.2, x: 0, hp: 3355, weaponId: 'laser' },
      {
        type: 'boss',
        z: 169.2,
        name: 'Doom Herald',
        hp: 4350,
        size: 2.7,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 178.2, left: add(2), right: sub(4) },
      { type: 'zombie_horde', z: 187.2, x: 1.0, count: 54, hpPerZombie: 12, moveSpeed: 5.5, mix: 'runners' },
      { type: 'zombie_horde', z: 196.2, x: -1.0, count: 90, hpPerZombie: 12, moveSpeed: 5.8, mix: 'tanks' },
      { type: 'gate_pair', z: 205.2, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 214.2,
        name: 'Apocalypse King',
        hp: 7900,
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
      shootGain: side.shootGain ?? 0.008,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'subtract') {
    return {
      shootGain: side.shootGain ?? 0.32,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'divide') {
    return { shootGain: side.shootGain ?? 0.07, maxValue: 1, shootable: true };
  }
  return {
    shootGain: side.shootGain ?? 0.15,
    maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
    shootable,
  };
}
