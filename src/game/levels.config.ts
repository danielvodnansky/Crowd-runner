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
/**
 * Average Player Curve (APC) — difficulty method
 * ----------------------------------------------
 * Calibrated on a continuous-time Boot Camp simulation of an average player:
 *  ~60% better gates, ~35% aim, ~55% takes ×2, one hazard chip, partial boss dodge.
 *
 * Combat fidelity (Simulation.ts):
 *  - Zombies rush (dist<40, speed×1.35); contact is 1 zombie : 1 soldier
 *  - Mini bosses do NOT block → must die in pass window (engage+ε)/speed
 *  - Final bosses block → TTK while nearly stopped
 *  - Gate hits from a small front-rank subset (soft growth)
 *
 * History middle ground: denser than the “farm forever” build, softer than the
 * unplayable soak/dense packs — gaps ~9–9.8z, light early packs, soak 0.85.
 */

function add(v: number, gain = 0.16): GateSide {
  return { op: 'add', value: v, shootGain: gain, shootable: true };
}
function mul(v: number, gain = 0.01): GateSide {
  return { op: 'multiply', value: v, shootGain: gain, shootable: true };
}
function sub(v: number, gain = 0.34): GateSide {
  return { op: 'subtract', value: v, shootGain: gain, shootable: true };
}
function div(v: number): GateSide {
  return { op: 'divide', value: v, shootGain: 0.08, shootable: true };
}

export const LEVELS: LevelDef[] = [
  {
    levelId: 1,
    name: 'Boot Camp',
    gimmick: 'Tutorial: střílej brány a bedny',
    length: 165,
    baseSpeed: 8.6,
    startingUnits: 10,
    startingWeapon: 'pistol',
    theme: { sky: 0x87b8e8, ground: 0x6b8f4e, accent: 0x3d6bb3 },
    entities: [
      { type: 'gate_pair', z: 6.9, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 16.7, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 26.5, x: 0, hp: 200, weaponId: 'smg' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 8, hpPerZombie: 6, moveSpeed: 4.2, mix: 'mixed' },
      { type: 'gate_pair', z: 53.8, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 63.6, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 73.4, x: 0.0, count: 10, hpPerZombie: 6, moveSpeed: 4.2, mix: 'mixed' },
      { type: 'weapon_target', z: 83.2, x: 2, hp: 335, weaponId: 'smg' },
      {
        type: 'boss',
        z: 93.0,
        name: 'Trainee Captain',
        hp: 650,
        size: 1.8,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 102.8, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 112.6, x: 1.0, count: 10, hpPerZombie: 6, moveSpeed: 4.2, mix: 'mixed' },
      { type: 'static_hazard', z: 122.4, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 132.2, x: 0.0, count: 18, hpPerZombie: 6, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'gate_pair', z: 142.0, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 151.8,
        name: 'Drill Sergeant',
        hp: 884,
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
    length: 163,
    baseSpeed: 8.8,
    startingUnits: 11,
    startingWeapon: 'pistol',
    theme: { sky: 0xe8c48a, ground: 0xb8956a, accent: 0xc45c2a },
    entities: [
      { type: 'gate_pair', z: 6.7, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 16.3, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.9, x: 0, hp: 220, weaponId: 'smg' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 9, hpPerZombie: 7, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'gate_pair', z: 53.6, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 63.2, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 72.8, x: 0.0, count: 16, hpPerZombie: 7, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'weapon_target', z: 82.4, x: 2, hp: 355, weaponId: 'assault_rifle' },
      {
        type: 'boss',
        z: 92.0,
        name: 'Canyon Scout',
        hp: 1100,
        size: 2.0,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 101.6, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 111.2, x: 1.0, count: 16, hpPerZombie: 7, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'static_hazard', z: 120.8, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 130.4, x: 0.0, count: 25, hpPerZombie: 7, moveSpeed: 4.4, mix: 'mixed' },
      { type: 'gate_pair', z: 140.0, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 149.6,
        name: 'Canyon Brute',
        hp: 1822,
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
    length: 161,
    baseSpeed: 8.9,
    startingUnits: 12,
    startingWeapon: 'smg',
    theme: { sky: 0x1a2238, ground: 0x2a3550, accent: 0x6a8cff },
    entities: [
      { type: 'gate_pair', z: 6.6, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 16.1, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.6, x: 0, hp: 455, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 13, hpPerZombie: 7, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'gate_pair', z: 53.5, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 63.0, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 72.5, x: 0.0, count: 22, hpPerZombie: 7, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'weapon_target', z: 82.0, x: 2, hp: 650, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 91.5,
        name: 'Night Stalker',
        hp: 1150,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 101.0, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 110.5, x: 1.0, count: 22, hpPerZombie: 7, moveSpeed: 4.3, mix: 'mixed' },
      { type: 'static_hazard', z: 120.0, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 129.5, x: 0.0, count: 35, hpPerZombie: 7, moveSpeed: 4.5, mix: 'mixed' },
      { type: 'gate_pair', z: 139.0, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 148.5,
        name: 'Raid Overlord',
        hp: 2400,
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
    baseSpeed: 9.0,
    startingUnits: 12,
    startingWeapon: 'smg',
    theme: { sky: 0x6a90b8, ground: 0x4a6070, accent: 0xff8844 },
    entities: [
      { type: 'gate_pair', z: 6.6, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 16.0, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.4, x: 0, hp: 455, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 14, hpPerZombie: 8, moveSpeed: 4.4, mix: 'mixed' },
      { type: 'gate_pair', z: 53.4, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.8, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 72.2, x: 0.0, count: 24, hpPerZombie: 8, moveSpeed: 4.4, mix: 'mixed' },
      { type: 'weapon_target', z: 81.6, x: 2, hp: 650, weaponId: 'shotgun' },
      {
        type: 'boss',
        z: 91.0,
        name: 'Bridge Guard',
        hp: 1150,
        size: 2.1,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 100.4, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 109.8, x: 1.0, count: 24, hpPerZombie: 8, moveSpeed: 4.4, mix: 'mixed' },
      { type: 'static_hazard', z: 119.2, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'zombie_horde', z: 128.6, x: 0.0, count: 38, hpPerZombie: 8, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'gate_pair', z: 138.0, left: add(2), right: div(2) },
      {
        type: 'boss',
        z: 147.4,
        name: 'Span Titan',
        hp: 2450,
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
    length: 196,
    baseSpeed: 9.1,
    startingUnits: 13,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x402028, ground: 0x5a3038, accent: 0xff5566 },
    entities: [
      { type: 'gate_pair', z: 6.5, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 15.8, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 25.1, x: 0, hp: 780, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 13, hpPerZombie: 8, moveSpeed: 4.5, mix: 'mixed' },
      { type: 'gate_pair', z: 53.3, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.6, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.9, x: 0.0, count: 23, hpPerZombie: 8, moveSpeed: 4.5, mix: 'mixed' },
      { type: 'weapon_target', z: 81.2, x: 2, hp: 645, weaponId: 'laser' },
      {
        type: 'boss',
        z: 90.5,
        name: 'Breach Warden',
        hp: 2675,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 99.8, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 109.1, x: 1.0, count: 23, hpPerZombie: 8, moveSpeed: 4.5, mix: 'mixed' },
      { type: 'static_hazard', z: 118.4, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 127.7, x: -2, hp: 1665, weaponId: 'laser' },
      {
        type: 'boss',
        z: 137.0,
        name: 'Gate Keeper',
        hp: 3050,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 146.3, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 155.6, x: 0.0, count: 23, hpPerZombie: 8, moveSpeed: 4.5, mix: 'mixed' },
      { type: 'zombie_horde', z: 164.9, x: 1.0, count: 36, hpPerZombie: 8, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'gate_pair', z: 174.2, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 183.5,
        name: 'Breach Colossus',
        hp: 7425,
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
    length: 194,
    baseSpeed: 9.3,
    startingUnits: 13,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x203040, ground: 0x3a4a55, accent: 0x44ffaa },
    entities: [
      { type: 'gate_pair', z: 6.4, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 15.6, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 24.8, x: 0, hp: 780, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 14, hpPerZombie: 9, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'gate_pair', z: 53.2, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.4, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.6, x: 0.0, count: 25, hpPerZombie: 9, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'weapon_target', z: 80.8, x: 2, hp: 645, weaponId: 'laser' },
      {
        type: 'boss',
        z: 90.0,
        name: 'Sprinter',
        hp: 2625,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 99.2, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 108.4, x: 1.0, count: 25, hpPerZombie: 9, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'static_hazard', z: 117.6, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 126.8, x: -2, hp: 1665, weaponId: 'laser' },
      {
        type: 'boss',
        z: 136.0,
        name: 'Gauntlet Ace',
        hp: 3000,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 145.2, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 154.4, x: 0.0, count: 25, hpPerZombie: 9, moveSpeed: 4.6, mix: 'mixed' },
      { type: 'zombie_horde', z: 163.6, x: 1.0, count: 39, hpPerZombie: 9, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'gate_pair', z: 172.8, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 182.0,
        name: 'Velocity King',
        hp: 7515,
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
    length: 229,
    baseSpeed: 9.1,
    startingUnits: 14,
    startingWeapon: 'shotgun',
    theme: { sky: 0x302848, ground: 0x3a3055, accent: 0xcc66ff },
    entities: [
      { type: 'gate_pair', z: 6.4, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 15.5, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 24.6, x: 0, hp: 795, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 15, hpPerZombie: 9, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'gate_pair', z: 53.1, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.2, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.3, x: 0.0, count: 27, hpPerZombie: 9, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'weapon_target', z: 80.4, x: 2, hp: 675, weaponId: 'laser' },
      {
        type: 'boss',
        z: 89.5,
        name: 'Marcher',
        hp: 2296,
        size: 2.0,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 98.6, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 107.7, x: 1.0, count: 27, hpPerZombie: 9, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'static_hazard', z: 116.8, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 125.9, x: -2, hp: 1730, weaponId: 'laser' },
      {
        type: 'boss',
        z: 135.0,
        name: 'Lieutenant',
        hp: 2603,
        size: 2.2,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 144.1, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 153.2, x: 0.0, count: 27, hpPerZombie: 9, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'weapon_target', z: 162.3, x: 0, hp: 1940, weaponId: 'laser' },
      {
        type: 'boss',
        z: 171.4,
        name: 'Captain',
        hp: 2931,
        size: 2.4,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 180.5, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 189.6, x: 1.0, count: 27, hpPerZombie: 9, moveSpeed: 4.7, mix: 'mixed' },
      { type: 'zombie_horde', z: 198.7, x: -1.0, count: 42, hpPerZombie: 9, moveSpeed: 4.8, mix: 'mixed' },
      { type: 'gate_pair', z: 207.8, left: add(2), right: sub(3) },
      {
        type: 'boss',
        z: 216.9,
        name: 'Overlord',
        hp: 8730,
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
    length: 193,
    baseSpeed: 9.2,
    startingUnits: 14,
    startingWeapon: 'shotgun',
    theme: { sky: 0x283038, ground: 0x3a454e, accent: 0x88aacc },
    entities: [
      { type: 'gate_pair', z: 6.4, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 15.5, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 24.6, x: 0, hp: 795, weaponId: 'laser' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 16, hpPerZombie: 10, moveSpeed: 4.7, mix: 'runners' },
      { type: 'gate_pair', z: 53.1, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.2, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.3, x: 0.0, count: 28, hpPerZombie: 10, moveSpeed: 4.7, mix: 'tanks' },
      { type: 'weapon_target', z: 80.4, x: 2, hp: 1665, weaponId: 'laser' },
      {
        type: 'boss',
        z: 89.5,
        name: 'Fog Fiend',
        hp: 3025,
        size: 2.1,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 98.6, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 107.7, x: 1.0, count: 28, hpPerZombie: 10, moveSpeed: 4.7, mix: 'tanks' },
      { type: 'static_hazard', z: 116.8, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 125.9, x: -2, hp: 1870, weaponId: 'laser' },
      {
        type: 'boss',
        z: 135.0,
        name: 'Siege Engine',
        hp: 3400,
        size: 2.4,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 144.1, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 153.2, x: 0.0, count: 28, hpPerZombie: 10, moveSpeed: 4.7, mix: 'runners' },
      { type: 'zombie_horde', z: 162.3, x: 1.0, count: 45, hpPerZombie: 10, moveSpeed: 4.9, mix: 'tanks' },
      { type: 'gate_pair', z: 171.4, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 180.5,
        name: 'Mist Tyrant',
        hp: 8550,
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
    length: 191,
    baseSpeed: 9.0,
    startingUnits: 15,
    startingWeapon: 'laser',
    theme: { sky: 0x2a3038, ground: 0x4a4e55, accent: 0xffaa44 },
    entities: [
      { type: 'gate_pair', z: 6.3, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 15.3, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 24.3, x: 0, hp: 2010, weaponId: 'laser' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 19, hpPerZombie: 10, moveSpeed: 4.8, mix: 'runners' },
      { type: 'gate_pair', z: 53.0, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.0, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.0, x: 0.0, count: 34, hpPerZombie: 10, moveSpeed: 4.8, mix: 'tanks' },
      { type: 'weapon_target', z: 80.0, x: 2, hp: 1800, weaponId: 'laser' },
      {
        type: 'boss',
        z: 89.0,
        name: 'Iron Knight',
        hp: 3350,
        size: 2.3,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 98.0, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 107.0, x: 1.0, count: 34, hpPerZombie: 10, moveSpeed: 4.8, mix: 'tanks' },
      { type: 'static_hazard', z: 116.0, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 125.0, x: -2, hp: 2010, weaponId: 'laser' },
      {
        type: 'boss',
        z: 134.0,
        name: 'Corridor Warden',
        hp: 3725,
        size: 2.5,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 143.0, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 152.0, x: 0.0, count: 34, hpPerZombie: 10, moveSpeed: 4.8, mix: 'runners' },
      { type: 'zombie_horde', z: 161.0, x: 1.0, count: 53, hpPerZombie: 10, moveSpeed: 5.0, mix: 'tanks' },
      { type: 'gate_pair', z: 170.0, left: add(2), right: sub(4) },
      {
        type: 'boss',
        z: 179.0,
        name: 'Iron Behemoth',
        hp: 10250,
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
    length: 227,
    baseSpeed: 9.1,
    startingUnits: 16,
    startingWeapon: 'laser',
    theme: { sky: 0x201018, ground: 0x2a1820, accent: 0xff4466 },
    entities: [
      { type: 'gate_pair', z: 6.3, left: add(2), right: add(3) },
      { type: 'gate_pair', z: 15.3, left: mul(2), right: add(3) },
      { type: 'weapon_target', z: 24.3, x: 0, hp: 2150, weaponId: 'laser' },
      { type: 'zombie_horde', z: 44.0, x: 0.0, count: 18, hpPerZombie: 11, moveSpeed: 4.9, mix: 'runners' },
      { type: 'gate_pair', z: 53.0, left: add(2), right: div(2) },
      { type: 'static_hazard', z: 62.0, x: -3.2, width: 2.0, subtype: 'spikes' },
      { type: 'zombie_horde', z: 71.0, x: 0.0, count: 32, hpPerZombie: 11, moveSpeed: 4.9, mix: 'tanks' },
      { type: 'weapon_target', z: 80.0, x: 2, hp: 1940, weaponId: 'laser' },
      {
        type: 'boss',
        z: 89.0,
        name: 'Vanguard',
        hp: 3575,
        size: 2.2,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 98.0, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 107.0, x: 1.0, count: 32, hpPerZombie: 11, moveSpeed: 4.9, mix: 'tanks' },
      { type: 'static_hazard', z: 116.0, x: 3.0, width: 2.2, subtype: 'saw' },
      { type: 'weapon_target', z: 125.0, x: -2, hp: 2150, weaponId: 'laser' },
      {
        type: 'boss',
        z: 134.0,
        name: 'Warlord',
        hp: 3950,
        size: 2.5,
        mini: true,
        attack: 'barrel',
      },
      { type: 'gate_pair', z: 143.0, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 152.0, x: 0.0, count: 32, hpPerZombie: 11, moveSpeed: 4.9, mix: 'runners' },
      { type: 'weapon_target', z: 161.0, x: 0, hp: 2355, weaponId: 'laser' },
      {
        type: 'boss',
        z: 170.0,
        name: 'Doom Herald',
        hp: 4325,
        size: 2.7,
        mini: true,
        attack: 'slam',
      },
      { type: 'gate_pair', z: 179.0, left: add(2), right: add(3) },
      { type: 'zombie_horde', z: 188.0, x: 1.0, count: 32, hpPerZombie: 11, moveSpeed: 4.9, mix: 'runners' },
      { type: 'zombie_horde', z: 197.0, x: -1.0, count: 50, hpPerZombie: 11, moveSpeed: 5.0, mix: 'tanks' },
      { type: 'gate_pair', z: 206.0, left: add(2), right: sub(3) },
      {
        type: 'boss',
        z: 215.0,
        name: 'Apocalypse King',
        hp: 10755,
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
      shootGain: side.shootGain ?? 0.01,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'subtract') {
    return {
      shootGain: side.shootGain ?? 0.34,
      maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
      shootable,
    };
  }
  if (side.op === 'divide') {
    return { shootGain: side.shootGain ?? 0.08, maxValue: 1, shootable: true };
  }
  return {
    shootGain: side.shootGain ?? 0.16,
    maxValue: side.maxValue ?? Number.POSITIVE_INFINITY,
    shootable,
  };
}
