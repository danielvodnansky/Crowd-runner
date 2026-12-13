import type { WeaponId } from './Weapons';

export type GateOp = 'add' | 'multiply' | 'subtract' | 'divide';

export interface GateSide {
  op: GateOp;
  value: number;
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
    }
  | {
      type: 'boss';
      z: number;
      name: string;
      hp: number;
      size: number;
      rewardWeapon?: WeaponId;
      attack?: 'slam' | 'barrel';
    };

export interface LevelDef {
  levelId: number;
  name: string;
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

export const LEVELS: LevelDef[] = [
  {
    levelId: 1,
    name: 'Boot Camp',
    length: 120,
    baseSpeed: 8.2,
    startingUnits: 5,
    startingWeapon: 'pistol',
    theme: { sky: 0x87b8e8, ground: 0x6b8f4e, accent: 0x3d6bb3 },
    entities: [
      { type: 'gate_pair', z: 18, left: { op: 'add', value: 8 }, right: { op: 'add', value: 5 } },
      { type: 'weapon_target', z: 32, x: 0, hp: 90, weaponId: 'smg' },
      { type: 'gate_pair', z: 48, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 10 } },
      { type: 'zombie_horde', z: 62, x: 0, count: 18, hpPerZombie: 8, moveSpeed: 1.6 },
      { type: 'static_hazard', z: 78, x: -2.8, width: 2.2, subtype: 'spikes' },
      { type: 'gate_pair', z: 92, left: { op: 'add', value: 12 }, right: { op: 'subtract', value: 4 } },
      {
        type: 'boss',
        z: 112,
        name: 'Drill Sergeant',
        hp: 650,
        size: 2.2,
        rewardWeapon: 'smg',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 2,
    name: 'Canyon Push',
    length: 145,
    baseSpeed: 8.5,
    startingUnits: 6,
    startingWeapon: 'pistol',
    theme: { sky: 0xe8c48a, ground: 0xb8956a, accent: 0xc45c2a },
    entities: [
      { type: 'gate_pair', z: 16, left: { op: 'add', value: 10 }, right: { op: 'multiply', value: 2 } },
      { type: 'static_hazard', z: 30, x: 2.5, width: 2.4, subtype: 'wall', frontal: true },
      { type: 'weapon_target', z: 42, x: -1.5, hp: 140, weaponId: 'smg' },
      { type: 'zombie_horde', z: 55, x: 1, count: 28, hpPerZombie: 10, moveSpeed: 2.0 },
      { type: 'gate_pair', z: 70, left: { op: 'add', value: 15 }, right: { op: 'multiply', value: 2 } },
      { type: 'weapon_target', z: 88, x: 0, hp: 220, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 102, x: -1, count: 36, hpPerZombie: 10, moveSpeed: 2.2 },
      { type: 'static_hazard', z: 118, x: 0, width: 3.2, subtype: 'saw' },
      {
        type: 'boss',
        z: 138,
        name: 'Canyon Brute',
        hp: 1600,
        size: 2.6,
        rewardWeapon: 'assault_rifle',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 3,
    name: 'Night Raid',
    length: 160,
    baseSpeed: 8.8,
    startingUnits: 8,
    startingWeapon: 'smg',
    theme: { sky: 0x1a1f3a, ground: 0x2a3348, accent: 0x5b7cfa },
    entities: [
      { type: 'gate_pair', z: 14, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 12 } },
      { type: 'static_hazard', z: 28, x: -3, width: 2, subtype: 'laser' },
      { type: 'static_hazard', z: 28, x: 3, width: 2, subtype: 'laser' },
      { type: 'weapon_target', z: 40, x: 0, hp: 180, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 52, x: 0, count: 40, hpPerZombie: 12, moveSpeed: 2.4 },
      { type: 'gate_pair', z: 68, left: { op: 'add', value: 20 }, right: { op: 'multiply', value: 3 } },
      { type: 'zombie_horde', z: 82, x: 2, count: 30, hpPerZombie: 12, moveSpeed: 2.6 },
      { type: 'weapon_target', z: 98, x: -1, hp: 280, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 112, x: 1.5, width: 2.8, subtype: 'spikes' },
      { type: 'gate_pair', z: 125, left: { op: 'subtract', value: 15 }, right: { op: 'add', value: 25 } },
      {
        type: 'boss',
        z: 152,
        name: 'Night King',
        hp: 2800,
        size: 2.8,
        rewardWeapon: 'shotgun',
        attack: 'slam',
      },
    ],
  },
  {
    levelId: 4,
    name: 'Bridge War',
    length: 175,
    baseSpeed: 9.0,
    startingUnits: 10,
    startingWeapon: 'smg',
    theme: { sky: 0x6a9bb8, ground: 0x5a6470, accent: 0xd4a017 },
    entities: [
      { type: 'gate_pair', z: 12, left: { op: 'add', value: 14 }, right: { op: 'multiply', value: 2 } },
      { type: 'weapon_target', z: 26, x: 2, hp: 160, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 40, x: 0, count: 45, hpPerZombie: 12, moveSpeed: 2.5 },
      { type: 'static_hazard', z: 55, x: -2.2, width: 2.6, subtype: 'wall', frontal: true },
      { type: 'gate_pair', z: 68, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 30 } },
      { type: 'zombie_horde', z: 82, x: -1.5, count: 50, hpPerZombie: 14, moveSpeed: 2.8 },
      { type: 'weapon_target', z: 98, x: 0, hp: 320, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 112, x: 2.8, width: 2.2, subtype: 'pit' },
      { type: 'gate_pair', z: 128, left: { op: 'add', value: 40 }, right: { op: 'divide', value: 2 } },
      { type: 'zombie_horde', z: 142, x: 1, count: 55, hpPerZombie: 14, moveSpeed: 3.0 },
      {
        type: 'boss',
        z: 168,
        name: 'Bridge Titan',
        hp: 4200,
        size: 3.0,
        rewardWeapon: 'laser',
        attack: 'barrel',
      },
    ],
  },
  {
    levelId: 5,
    name: 'Final Breach',
    length: 190,
    baseSpeed: 9.2,
    startingUnits: 12,
    startingWeapon: 'assault_rifle',
    theme: { sky: 0x4a2030, ground: 0x3a3038, accent: 0xff3344 },
    entities: [
      { type: 'gate_pair', z: 12, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 18 } },
      { type: 'static_hazard', z: 24, x: 0, width: 2.4, subtype: 'saw' },
      { type: 'weapon_target', z: 36, x: -2, hp: 240, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 50, x: 0, count: 60, hpPerZombie: 15, moveSpeed: 2.8 },
      { type: 'gate_pair', z: 64, left: { op: 'add', value: 35 }, right: { op: 'multiply', value: 3 } },
      { type: 'static_hazard', z: 78, x: -3, width: 2, subtype: 'laser' },
      { type: 'static_hazard', z: 78, x: 3, width: 2, subtype: 'laser' },
      { type: 'zombie_horde', z: 92, x: 1.5, count: 48, hpPerZombie: 16, moveSpeed: 3.1 },
      { type: 'weapon_target', z: 108, x: 0, hp: 400, weaponId: 'laser' },
      { type: 'gate_pair', z: 122, left: { op: 'subtract', value: 20 }, right: { op: 'add', value: 50 } },
      { type: 'zombie_horde', z: 138, x: -1, count: 70, hpPerZombie: 16, moveSpeed: 3.2 },
      { type: 'static_hazard', z: 152, x: 2, width: 3, subtype: 'spikes' },
      {
        type: 'boss',
        z: 182,
        name: 'Breach Overlord',
        hp: 6500,
        size: 3.4,
        rewardWeapon: 'laser',
        attack: 'slam',
      },
    ],
  },
];

export function getLevel(id: number): LevelDef {
  return LEVELS.find((l) => l.levelId === id) ?? LEVELS[0];
}
