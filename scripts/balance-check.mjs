/**
 * Crowd Runner v5 balance check.
 * Models gate choices, shootable-gate buffs, DPS melt, melee, minis + final bosses.
 *
 * Difficulty curve:
 *  L1 tutorial → L7 overlord; length 280–420; speed 8.0–9.6
 *  Optimal play shoots gates + takes good sides + melts crates
 *  Sloppy skips shoots, picks worse gates, eats hazard chips
 */
const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0, meleeMul: 1.0 },
  smg: { damage: 11, fireRate: 2.4, meleeMul: 1.1 },
  assault_rifle: { damage: 32, fireRate: 1.35, meleeMul: 1.25 },
  shotgun: { damage: 48, fireRate: 0.85, meleeMul: 1.45 },
  laser: { damage: 22, fireRate: 4.2, meleeMul: 1.6 },
};

/** Mirrored from levels.config.ts — keep in sync */
const LEVELS = [
  {
    levelId: 1, name: 'Boot Camp', length: 280, baseSpeed: 8.0, startingUnits: 5, startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 4, shootGain: 1, maxValue: 80 }, right: { op: 'add', value: 6, shootGain: 1, maxValue: 80 } },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 8, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 70, weaponId: 'smg' },
      { type: 'zombie_horde', count: 14, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'add', value: 10, shootGain: 1, maxValue: 80 }, right: { op: 'add', value: 5, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 20, hpPerZombie: 8 },
      { type: 'gate_pair', left: { op: 'add', value: 12, shootGain: 1, maxValue: 80 }, right: { op: 'subtract', value: 6, shootGain: 1, maxValue: 40 } },
      { type: 'weapon_target', hp: 120, weaponId: 'smg' },
      { type: 'static_hazard' },
      { type: 'boss', hp: 480, mini: true },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 15, shootGain: 1, maxValue: 80 } },
      { type: 'zombie_horde', count: 24, hpPerZombie: 9 },
      { type: 'gate_pair', left: { op: 'add', value: 18, shootGain: 1, maxValue: 80 }, right: { op: 'add', value: 10, shootGain: 1, maxValue: 80 } },
      { type: 'boss', hp: 900, mini: false, rewardWeapon: 'smg' },
    ],
  },
  {
    levelId: 2, name: 'Canyon Push', length: 320, baseSpeed: 8.3, startingUnits: 6, startingWeapon: 'pistol',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 8, shootGain: 1, maxValue: 80 }, right: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 110, weaponId: 'smg' },
      { type: 'zombie_horde', count: 22, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'add', value: 12, shootGain: 1, maxValue: 80 }, right: { op: 'add', value: 7, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 30, hpPerZombie: 10 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 14, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 180, weaponId: 'assault_rifle' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 28, hpPerZombie: 11 },
      { type: 'boss', hp: 900, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 20, shootGain: 1, maxValue: 80 }, right: { op: 'subtract', value: 8, shootGain: 1, maxValue: 40 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 40, hpPerZombie: 11 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 22, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 220, weaponId: 'assault_rifle' },
      { type: 'boss', hp: 2200, mini: false, rewardWeapon: 'assault_rifle' },
    ],
  },
  {
    levelId: 3, name: 'Night Raid', length: 340, baseSpeed: 8.5, startingUnits: 8, startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 10, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 150, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', count: 32, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'subtract', value: 12, shootGain: 1, maxValue: 50 }, right: { op: 'add', value: 16, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 26, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'add', value: 18, shootGain: 1, maxValue: 80 }, right: { op: 'multiply', value: 3, shootGain: 0.1, maxValue: 4 } },
      { type: 'weapon_target', hp: 240, weaponId: 'shotgun' },
      { type: 'boss', hp: 1200, mini: true },
      { type: 'gate_pair', left: { op: 'subtract', value: 18, shootGain: 1, maxValue: 60 }, right: { op: 'add', value: 22, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 45, hpPerZombie: 12 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 28, shootGain: 1, maxValue: 80 } },
      { type: 'zombie_horde', count: 36, hpPerZombie: 13 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 30, shootGain: 1, maxValue: 80 }, right: { op: 'divide', value: 2 } },
      { type: 'boss', hp: 3600, mini: false, rewardWeapon: 'shotgun' },
    ],
  },
  {
    levelId: 4, name: 'Bridge War', length: 360, baseSpeed: 8.7, startingUnits: 10, startingWeapon: 'smg',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 12, shootGain: 1, maxValue: 80 }, right: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 } },
      { type: 'weapon_target', hp: 140, weaponId: 'assault_rifle' },
      { type: 'zombie_horde', count: 40, hpPerZombie: 12 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 24, shootGain: 1, maxValue: 80 } },
      { type: 'zombie_horde', count: 48, hpPerZombie: 13 },
      { type: 'weapon_target', hp: 260, weaponId: 'shotgun' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 28, shootGain: 1, maxValue: 80 }, right: { op: 'subtract', value: 10, shootGain: 1, maxValue: 40 } },
      { type: 'zombie_horde', count: 35, hpPerZombie: 14 },
      { type: 'boss', hp: 1600, mini: true },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 32, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 55, hpPerZombie: 14 },
      { type: 'weapon_target', hp: 300, weaponId: 'shotgun' },
      { type: 'gate_pair', left: { op: 'add', value: 36, shootGain: 1, maxValue: 80 }, right: { op: 'divide', value: 2 } },
      { type: 'zombie_horde', count: 42, hpPerZombie: 14 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 40, shootGain: 1, maxValue: 80 } },
      { type: 'boss', hp: 5200, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 5, name: 'Final Breach', length: 380, baseSpeed: 8.9, startingUnits: 12, startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 16, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 200, weaponId: 'shotgun' },
      { type: 'zombie_horde', count: 50, hpPerZombie: 15 },
      { type: 'gate_pair', left: { op: 'add', value: 30, shootGain: 1, maxValue: 80 }, right: { op: 'multiply', value: 3, shootGain: 0.1, maxValue: 4 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 40, hpPerZombie: 15 },
      { type: 'boss', hp: 1800, mini: true },
      { type: 'weapon_target', hp: 340, weaponId: 'laser' },
      { type: 'gate_pair', left: { op: 'subtract', value: 22, shootGain: 1, maxValue: 70 }, right: { op: 'add', value: 40, shootGain: 1, maxValue: 80 } },
      { type: 'zombie_horde', count: 60, hpPerZombie: 16 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 45, shootGain: 1, maxValue: 80 } },
      { type: 'boss', hp: 2400, mini: true },
      { type: 'zombie_horde', count: 55, hpPerZombie: 16 },
      { type: 'gate_pair', left: { op: 'add', value: 50, shootGain: 1, maxValue: 80 }, right: { op: 'divide', value: 2 } },
      { type: 'weapon_target', hp: 380, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 55, shootGain: 1, maxValue: 80 } },
      { type: 'boss', hp: 7800, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 6, name: 'Speed Gauntlet', length: 400, baseSpeed: 9.6, startingUnits: 14, startingWeapon: 'assault_rifle',
    entities: [
      { type: 'gate_pair', left: { op: 'add', value: 14, shootGain: 1, maxValue: 80 }, right: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 36, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'subtract', value: 16, shootGain: 1.2, maxValue: 80 }, right: { op: 'add', value: 20, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 220, weaponId: 'shotgun' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 30, hpPerZombie: 14 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 28, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'boss', hp: 2000, mini: true },
      { type: 'gate_pair', left: { op: 'subtract', value: 20, shootGain: 1.5, maxValue: 90 }, right: { op: 'add', value: 32, shootGain: 1, maxValue: 80 } },
      { type: 'zombie_horde', count: 50, hpPerZombie: 15 },
      { type: 'weapon_target', hp: 320, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'multiply', value: 3, shootGain: 0.1, maxValue: 4 }, right: { op: 'add', value: 36, shootGain: 1, maxValue: 80 } },
      { type: 'zombie_horde', count: 44, hpPerZombie: 15 },
      { type: 'static_hazard' },
      { type: 'gate_pair', left: { op: 'add', value: 42, shootGain: 1, maxValue: 80 }, right: { op: 'divide', value: 2 } },
      { type: 'boss', hp: 2600, mini: true },
      { type: 'zombie_horde', count: 60, hpPerZombie: 16 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 48, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 360, weaponId: 'laser' },
      { type: 'boss', hp: 9000, mini: false, rewardWeapon: 'laser' },
    ],
  },
  {
    levelId: 7, name: 'Overlord March', length: 420, baseSpeed: 9.0, startingUnits: 16, startingWeapon: 'shotgun',
    entities: [
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 18, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 200, weaponId: 'shotgun' },
      { type: 'zombie_horde', count: 45, hpPerZombie: 15 },
      { type: 'gate_pair', left: { op: 'add', value: 24, shootGain: 1, maxValue: 80 }, right: { op: 'subtract', value: 12, shootGain: 1, maxValue: 40 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 38, hpPerZombie: 15 },
      { type: 'boss', hp: 2200, mini: true },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 30, shootGain: 1, maxValue: 80 } },
      { type: 'weapon_target', hp: 320, weaponId: 'laser' },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 55, hpPerZombie: 16 },
      { type: 'gate_pair', left: { op: 'subtract', value: 24, shootGain: 1.2, maxValue: 100 }, right: { op: 'add', value: 40, shootGain: 1, maxValue: 80 } },
      { type: 'boss', hp: 2800, mini: true },
      { type: 'zombie_horde', count: 50, hpPerZombie: 16 },
      { type: 'gate_pair', left: { op: 'multiply', value: 3, shootGain: 0.1, maxValue: 4 }, right: { op: 'add', value: 48, shootGain: 1, maxValue: 80 } },
      { type: 'static_hazard' },
      { type: 'weapon_target', hp: 400, weaponId: 'laser' },
      { type: 'zombie_horde', count: 65, hpPerZombie: 17 },
      { type: 'boss', hp: 3400, mini: true },
      { type: 'gate_pair', left: { op: 'add', value: 55, shootGain: 1, maxValue: 80 }, right: { op: 'divide', value: 2 } },
      { type: 'static_hazard' },
      { type: 'zombie_horde', count: 70, hpPerZombie: 17 },
      { type: 'gate_pair', left: { op: 'multiply', value: 2, shootGain: 0.1, maxValue: 5 }, right: { op: 'add', value: 60, shootGain: 1, maxValue: 80 } },
      { type: 'boss', hp: 11000, mini: false, rewardWeapon: 'laser' },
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
      return Math.max(1, units + Math.round(value));
    case 'multiply':
      return Math.max(1, Math.floor(units * value));
    case 'subtract':
      return Math.max(1, units - Math.round(value));
    case 'divide':
      return Math.max(1, Math.floor(units / Math.max(1, value)));
    default:
      return units;
  }
}

/** Optimal: shoot add/mul gates toward ~40% of room to max; repair subtract toward 0 then add a bit */
function shootBuff(side, optimal) {
  if (!side) return { ...side };
  const s = { ...side };
  if (!optimal) return s;
  if (s.op === 'add') {
    const max = s.maxValue;
    const bump = Math.max(4, Math.floor(s.value * 0.35) + 3);
    s.value = Number.isFinite(max) ? Math.min(max, s.value + bump) : s.value + bump;
  } else if (s.op === 'multiply') {
    s.value = Math.min(s.maxValue ?? 8, Math.round((s.value + 0.4) * 10) / 10);
  } else if (s.op === 'subtract') {
    s.value = Math.max(0, s.value - 6);
    if (s.value <= 0) {
      s.op = 'add';
      s.value = 4;
    }
  } else if (s.op === 'divide') {
    s.value = Math.max(1, s.value - 0.75);
    if (s.value <= 1.05) {
      s.op = 'add';
      s.value = 4;
    }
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
    return Math.max(1, player - loss);
  }
  return 0;
}

function simulate(level, optimal) {
  let units = level.startingUnits;
  let weapon = level.startingWeapon;
  let time = 0;
  const travel = level.length / level.baseSpeed;
  time += travel * 0.15; // baseline movement share

  for (const e of level.entities) {
    if (e.type === 'gate_pair') {
      units = chooseGate(units, e.left, e.right, optimal);
    } else if (e.type === 'weapon_target') {
      const need = e.hp / dps(units, weapon);
      time += need;
      if (optimal || need < 5) weapon = e.weaponId;
    } else if (e.type === 'zombie_horde') {
      const melt = (e.count * e.hpPerZombie) / dps(units, weapon);
      time += Math.min(melt, 3);
      if (melt > 4) {
        units = melee(units, weapon, e.count, e.hpPerZombie);
        if (units < 1) return { win: false, units: 0, weapon, time };
      }
    } else if (e.type === 'static_hazard') {
      if (!optimal) units = Math.max(1, units - Math.ceil(units * 0.18));
    } else if (e.type === 'boss') {
      const melt = e.hp / dps(units, weapon);
      time += melt;
      const cap = e.mini ? 10 : 16;
      if (melt > cap) return { win: false, units, weapon, time, reason: 'boss_ttk' };
      if (e.rewardWeapon) weapon = e.rewardWeapon;
      if (!optimal) units = Math.max(1, units - Math.ceil(units * (e.mini ? 0.08 : 0.12)));
    }
  }
  return { win: units >= 1, units, weapon, time };
}

console.log('Crowd Runner v5 balance check\n');
console.log('Shootable gates: optimal buffs values before crossing; sloppy uses base values.');
console.log('Hits model: DPS = units × damage × fireRate\n');

let allPass = true;
for (const level of LEVELS) {
  const opt = simulate(level, true);
  const sloppy = simulate(level, false);
  const gatesMatter = opt.units > sloppy.units + 5 || opt.weapon !== sloppy.weapon;
  const pass = opt.win && opt.time < 140 && gatesMatter && (!sloppy.win || opt.units > sloppy.units);
  allPass = allPass && pass;
  console.log(`L${level.levelId} ${level.name} (len=${level.length}, spd=${level.baseSpeed})`);
  console.log(
    `  optimal units=${opt.units} weapon=${opt.weapon} time≈${opt.time.toFixed(1)}s win=${opt.win}`,
  );
  console.log(
    `  sloppy  units=${sloppy.units} weapon=${sloppy.weapon} time≈${sloppy.time.toFixed(1)}s win=${sloppy.win}`,
  );
  console.log(`  ${pass ? 'PASS' : 'FAIL'} — skill gap: ${gatesMatter}, winnable: ${opt.win}\n`);
}

if (!allPass) {
  console.error('Balance check FAILED');
  process.exit(1);
}
console.log('All 7 levels PASS.');
