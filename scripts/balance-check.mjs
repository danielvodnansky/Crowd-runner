/**
 * Offline balance simulation for Crowd Runner v4.
 * Mirrors levels.config.ts — keep in sync when editing levels.
 */
const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0, meleeMul: 1.0 },
  smg: { damage: 11, fireRate: 2.4, meleeMul: 1.1 },
  assault_rifle: { damage: 32, fireRate: 1.35, meleeMul: 1.25 },
  shotgun: { damage: 48, fireRate: 0.85, meleeMul: 1.45 },
  laser: { damage: 22, fireRate: 4.2, meleeMul: 1.6 },
};

const LEVELS = [
  {
    levelId: 1,
    name: 'Boot Camp',
    length: 120,
    baseSpeed: 8.2,
    startingUnits: 5,
    startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', z: 18, left: { op: 'add', value: 8 }, right: { op: 'add', value: 5 } },
      { type: 'weapon_target', z: 32, hp: 90, weaponId: 'smg' },
      { type: 'gate_pair', z: 48, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 10 } },
      { type: 'zombie_horde', z: 62, count: 18, hpPerZombie: 8 },
      { type: 'static_hazard', z: 78 },
      { type: 'gate_pair', z: 92, left: { op: 'add', value: 12 }, right: { op: 'subtract', value: 4 } },
      { type: 'boss', z: 112, hp: 650, rewardWeapon: 'smg' },
    ],
  },
  {
    levelId: 2,
    name: 'Canyon Push',
    length: 145,
    baseSpeed: 8.5,
    startingUnits: 6,
    startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', z: 16, left: { op: 'add', value: 10 }, right: { op: 'multiply', value: 2 } },
      { type: 'static_hazard', z: 30 },
      { type: 'weapon_target', z: 42, hp: 140, weaponId: 'smg' },
      { type: 'zombie_horde', z: 55, count: 28, hpPerZombie: 10 },
      { type: 'gate_pair', z: 70, left: { op: 'add', value: 15 }, right: { op: 'multiply', value: 2 } },
      { type: 'weapon_target', z: 88, hp: 220, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 102, count: 36, hpPerZombie: 10 },
      { type: 'static_hazard', z: 118 },
      { type: 'boss', z: 138, hp: 1600, rewardWeapon: 'assault_rifle' },
    ],
  },
  {
    levelId: 3,
    name: 'Night Raid',
    length: 160,
    baseSpeed: 8.8,
    startingUnits: 8,
    startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', z: 14, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 12 } },
      { type: 'static_hazard', z: 28 },
      { type: 'weapon_target', z: 40, hp: 180, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 52, count: 40, hpPerZombie: 12 },
      { type: 'gate_pair', z: 68, left: { op: 'add', value: 20 }, right: { op: 'multiply', value: 3 } },
      { type: 'zombie_horde', z: 82, count: 30, hpPerZombie: 12 },
      { type: 'weapon_target', z: 98, hp: 280, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 112 },
      { type: 'gate_pair', z: 125, left: { op: 'subtract', value: 15 }, right: { op: 'add', value: 25 } },
      { type: 'boss', z: 152, hp: 2800, rewardWeapon: 'shotgun' },
    ],
  },
  {
    levelId: 4,
    name: 'Bridge War',
    length: 175,
    baseSpeed: 9.0,
    startingUnits: 10,
    startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', z: 12, left: { op: 'add', value: 14 }, right: { op: 'multiply', value: 2 } },
      { type: 'weapon_target', z: 26, hp: 160, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', z: 40, count: 45, hpPerZombie: 12 },
      { type: 'static_hazard', z: 55 },
      { type: 'gate_pair', z: 68, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 30 } },
      { type: 'zombie_horde', z: 82, count: 50, hpPerZombie: 14 },
      { type: 'weapon_target', z: 98, hp: 320, weaponId: 'shotgun' },
      { type: 'static_hazard', z: 112 },
      { type: 'gate_pair', z: 128, left: { op: 'add', value: 40 }, right: { op: 'divide', value: 2 } },
      { type: 'zombie_horde', z: 142, count: 55, hpPerZombie: 14 },
      { type: 'boss', z: 168, hp: 4200, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 5,
    name: 'Final Breach',
    length: 190,
    baseSpeed: 9.2,
    startingUnits: 12,
    startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', z: 12, left: { op: 'multiply', value: 2 }, right: { op: 'add', value: 18 } },
      { type: 'static_hazard', z: 24 },
      { type: 'weapon_target', z: 36, hp: 240, weaponId: 'shotgun' },
      { type: 'zombie_horde', z: 50, count: 60, hpPerZombie: 15 },
      { type: 'gate_pair', z: 64, left: { op: 'add', value: 35 }, right: { op: 'multiply', value: 3 } },
      { type: 'static_hazard', z: 78 },
      { type: 'zombie_horde', z: 92, count: 48, hpPerZombie: 16 },
      { type: 'weapon_target', z: 108, hp: 400, weaponId: 'laser' },
      { type: 'gate_pair', z: 122, left: { op: 'subtract', value: 20 }, right: { op: 'add', value: 50 } },
      { type: 'zombie_horde', z: 138, count: 70, hpPerZombie: 16 },
      { type: 'static_hazard', z: 152 },
      { type: 'boss', z: 182, hp: 6500, rewardWeapon: 'laser' },
    ],
  },
];

function dps(units, weaponId) {
  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  return units * w.damage * w.fireRate;
}

function applyGate(units, op, value) {
  switch (op) {
    case 'add':
      return Math.max(1, units + value);
    case 'multiply':
      return Math.max(1, Math.floor(units * value));
    case 'subtract':
      return Math.max(1, units - value);
    case 'divide':
      return Math.max(1, Math.floor(units / Math.max(1, value)));
    default:
      return units;
  }
}

function chooseGate(units, left, right, optimal) {
  const l = applyGate(units, left.op, left.value);
  const r = applyGate(units, right.op, right.value);
  return optimal ? Math.max(l, r) : Math.min(l, r);
}

function melee(player, weaponId, count, hpPer) {
  const mul = (WEAPONS[weaponId] || WEAPONS.pistol).meleeMul;
  const pStr = player * mul;
  const hStr = count * Math.max(1, hpPer / 10);
  if (pStr >= hStr) {
    const loss = Math.max(1, Math.ceil(hStr / mul));
    return { player: Math.max(1, player - loss), horde: 0 };
  }
  return { player: 0, horde: count };
}

function simulate(level, optimal) {
  let units = level.startingUnits;
  let weapon = level.startingWeapon;
  let time = 0;
  const speed = level.baseSpeed;
  let z = 0;

  for (const e of level.entities) {
    time += Math.max(0, e.z - z) / speed;
    z = e.z;

    if (e.type === 'gate_pair') {
      units = chooseGate(units, e.left, e.right, optimal);
    } else if (e.type === 'weapon_target') {
      const need = e.hp / dps(units, weapon);
      time += need;
      if (optimal || need < 4.5) weapon = e.weaponId;
    } else if (e.type === 'zombie_horde') {
      const melt = (e.count * e.hpPerZombie) / dps(units, weapon);
      time += Math.min(melt, 2.5);
      if (melt > 3.5) {
        const m = melee(units, weapon, e.count, e.hpPerZombie);
        units = m.player;
        if (units < 1) return { win: false, units: 0, weapon, time };
      }
    } else if (e.type === 'static_hazard') {
      if (!optimal) units = Math.max(1, units - Math.ceil(units * 0.2));
    } else if (e.type === 'boss') {
      const melt = e.hp / dps(units, weapon);
      time += melt;
      if (melt > 14) return { win: false, units, weapon, time, reason: 'boss_ttk' };
      if (e.rewardWeapon) weapon = e.rewardWeapon;
      if (!optimal) units = Math.max(1, units - Math.ceil(units * 0.12));
    }
  }
  return { win: units >= 1, units, weapon, time };
}

console.log('Crowd Runner v4 balance check\n');
console.log('DPS = units × damage × fireRate');
console.log('Hordes: ranged melt or melee exchange; hazards: footprint / dodge\n');

let allPass = true;
for (const level of LEVELS) {
  const opt = simulate(level, true);
  const sloppy = simulate(level, false);
  const gatesMatter = opt.units > sloppy.units || opt.weapon !== sloppy.weapon;
  const pass = opt.win && opt.time < 90 && gatesMatter;
  allPass = allPass && pass;
  console.log(`L${level.levelId} ${level.name}`);
  console.log(
    `  optimal units=${opt.units} weapon=${opt.weapon} time≈${opt.time.toFixed(1)}s win=${opt.win}`,
  );
  console.log(
    `  sloppy  units=${sloppy.units} weapon=${sloppy.weapon} time≈${sloppy.time.toFixed(1)}s win=${sloppy.win}`,
  );
  console.log(`  ${pass ? 'PASS' : 'FAIL'} — gates matter: ${gatesMatter}, winnable: ${opt.win}\n`);
}

if (!allPass) {
  console.error('Balance check FAILED');
  process.exit(1);
}
console.log('All levels PASS.');
