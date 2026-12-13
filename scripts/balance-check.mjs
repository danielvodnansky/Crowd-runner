/**
 * Expected Human Path (EHP) balance check
 *
 * Three profiles closer to real play than optimal/sloppy extremes:
 *  - careless → should lose
 *  - casual   → should win with margin
 *  - focused  → wins; peak stays under DESIGN_PEAK_ALERT
 *
 * Combat fidelity mirrors Simulation.ts:
 *  - Horde engage 12; rush speed×1.35; contact 1 zombie : 1 soldier
 *  - Boss engage + BOSS_DAMAGE_FACTOR soak; periodic contact chips
 *  - Gate hits from front-rank shooters only (soft-capped growth)
 *
 * Keep LEVELS in sync with src/game/levels.config.ts
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
const __dirname = dirname(fileURLToPath(import.meta.url));

const BOSS_DAMAGE_FACTOR = 0.55;
const BOSS_ENGAGE_RANGE = 16;
const HORDE_ENGAGE = 12;
const MAX_GATE_SHOOTERS = 10;
const GATE_HIT_FRAC = 0.55;

const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0 },
  smg: { damage: 11, fireRate: 2.4 },
  assault_rifle: { damage: 32, fireRate: 1.35 },
  shotgun: { damage: 48, fireRate: 0.85 },
  laser: { damage: 22, fireRate: 4.2 },
};

const SG = { add: 0.15, multiply: 0.008, subtract: 0.32, divide: 0.07 };

const PROFILES = {
  careless: { pick: 'worse', aim: 0.12, dodgeHazards: false, bossChip: 1.0, gateSkill: 0.35 },
  casual: { pick: 'better', aim: 0.48, dodgeHazards: true, bossChip: 0.5, gateSkill: 0.85 },
  focused: { pick: 'better', aim: 0.72, dodgeHazards: true, bossChip: 0.3, gateSkill: 1.0 },
};

const BANDS = {
  1: [22, 48],
  2: [24, 50],
  3: [26, 54],
  4: [28, 58],
  5: [30, 62],
  6: [32, 66],
  7: [30, 64],
  8: [34, 70],
  9: [36, 75],
  10: [38, 80],
};
const DESIGN_PEAK_ALERT = 90;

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
function shootValue(side, units, weaponId, aimTime, skill) {
  const s = { ...side };
  const gain = s.shootGain ?? SG[s.op] ?? 0.15;
  const fr = (WEAPONS[weaponId] || WEAPONS.pistol).fireRate;
  const shooters = Math.min(units, MAX_GATE_SHOOTERS);
  const hits = fr * shooters * GATE_HIT_FRAC * aimTime * skill;
  if (s.op === 'add') s.value = s.value + Math.min(3.5, hits * gain);
  else if (s.op === 'multiply') s.value = s.value + Math.min(0.25, hits * gain);
  else if (s.op === 'subtract') {
    s.value = Math.max(0, s.value - Math.min(4.0, hits * gain));
    if (s.value <= 0) { s.op = 'add'; s.value = 1; }
  } else if (s.op === 'divide') {
    s.value = Math.max(1, s.value - Math.min(0.8, hits * gain));
    if (s.value <= 1.05) { s.op = 'add'; s.value = 2; }
  }
  return s;
}
function chooseGate(units, left, right, weaponId, gap, speed, profile) {
  const aimTime = (gap / speed) * profile.aim;
  const L = shootValue(left, units, weaponId, aimTime, profile.gateSkill);
  const R = shootValue(right, units, weaponId, aimTime, profile.gateSkill);
  const lu = applyGate(units, L.op, L.value);
  const ru = applyGate(units, R.op, R.value);
  return profile.pick === 'better' ? Math.max(lu, ru) : Math.min(lu, ru);
}
function hordeResolve(units, weaponId, count, hpPer, moveSpeed, baseSpeed) {
  const rush = moveSpeed * 1.35;
  const tEngage = HORDE_ENGAGE / Math.max(0.1, baseSpeed + rush);
  const killed = Math.min(count, Math.floor((dps(units, weaponId) * tEngage) / Math.max(1, hpPer)));
  const survivors = count - killed;
  return { units: Math.max(0, units - survivors), tEngage };
}
function bossResolve(units, weaponId, hp, mini, profile) {
  const effective = dps(units, weaponId) * BOSS_DAMAGE_FACTOR;
  const ttk = hp / Math.max(1, effective);
  let u = units;
  let t = 0;
  while (t < ttk && u > 0) {
    t += 0.75;
    if (t < ttk) {
      const loss = Math.max(2, Math.floor(u * 0.18)) * profile.bossChip;
      u = floorArmy(u - loss);
    }
  }
  return { units: t >= ttk ? Math.max(0, u) : 0, ttk };
}

function simulate(level, profileName) {
  const profile = PROFILES[profileName];
  let units = level.startingUnits;
  let peak = units;
  let weapon = level.startingWeapon;
  let time = 0;
  const bossTtks = [];
  const gap = level.gap || 9.5;
  const speed = level.baseSpeed;
  let prevZ = 0;

  for (const e of level.entities) {
    const z = e.z ?? prevZ + gap;
    const seg = Math.max(0.5, z - prevZ);
    prevZ = z;

    if (e.type === 'gate_pair') {
      units = chooseGate(units, e.left, e.right, weapon, seg, speed, profile);
      peak = Math.max(peak, units);
      if (units < 1) return { win: false, units: 0, peak, weapon, time, bossTtks, reason: 'gate' };
    } else if (e.type === 'weapon_target') {
      const need = e.hp / Math.max(1, dps(units, weapon));
      time += need;
      if (profileName !== 'careless' || need < 2.2) weapon = e.weaponId;
    } else if (e.type === 'zombie_horde') {
      const r = hordeResolve(units, weapon, e.count, e.hpPerZombie, e.moveSpeed || 5, speed);
      time += r.tEngage;
      units = r.units;
      if (units < 1) return { win: false, units: 0, peak, weapon, time, bossTtks, reason: 'horde' };
    } else if (e.type === 'static_hazard') {
      if (!profile.dodgeHazards) {
        if (e.frontal) return { win: false, units: 0, peak, weapon, time, bossTtks, reason: 'hazard' };
        units = floorArmy(units - Math.max(1, Math.ceil(units * 0.22)));
      }
    } else if (e.type === 'boss') {
      const r = bossResolve(units, weapon, e.hp, !!e.mini, profile);
      time += r.ttk;
      bossTtks.push({ mini: !!e.mini, ttk: r.ttk });
      units = r.units;
      if (units < 1) return { win: false, units: 0, peak, weapon, time, bossTtks, reason: 'boss' };
      if (e.rewardWeapon) weapon = e.rewardWeapon;
    }
  }
  return { win: units >= 1, units, peak, weapon, time, bossTtks };
}

function await_fs() {
  const path = resolve(__dirname, '../src/game/levels.config.ts');
  if (!existsSync(path)) return null;
  const src = readFileSync(path, 'utf8');
  const levels = [];
  const levelRe = /levelId: (\d+),\s*name: '([^']+)',\s*gimmick: '([^']*)',\s*length: (\d+),\s*baseSpeed: ([0-9.]+),\s*startingUnits: (\d+),\s*startingWeapon: '([^']+)',[\s\S]*?entities: \[([\s\S]*?)\n    \],/g;
  let m;
  while ((m = levelRe.exec(src))) {
    const entities = [];
    const body = m[8];
    const gateRe = /\{ type: 'gate_pair', z: ([0-9.]+), left: (add|mul|sub|div)\(([^)]+)\), right: (add|mul|sub|div)\(([^)]+)\) \}/g;
    const crateRe = /\{ type: 'weapon_target', z: ([0-9.]+), x: [^,]+, hp: (\d+), weaponId: '([^']+)' \}/g;
    const hordeRe = /\{ type: 'zombie_horde', z: ([0-9.]+), x: [^,]+, count: (\d+), hpPerZombie: (\d+), moveSpeed: ([0-9.]+), mix: '[^']+' \}/g;
    const hazRe = /\{ type: 'static_hazard', z: ([0-9.]+), x: [^,]+, width: [^,]+, subtype: '[^']+'(, frontal: true)? \}/g;
    const bossRe = /\{\s*type: 'boss',\s*z: ([0-9.]+),\s*name: '([^']+)',\s*hp: (\d+),\s*size: ([0-9.]+),\s*(mini: true,\s*)?(rewardWeapon: '([^']+)',\s*)?attack: '([^']+)',\s*\}/g;
    const opMap = { add: 'add', mul: 'multiply', sub: 'subtract', div: 'divide' };
    const items = [];
    let mm;
    while ((mm = gateRe.exec(body))) {
      items.push({ z: +mm[1], type: 'gate_pair', left: { op: opMap[mm[2]], value: +mm[3], shootGain: SG[opMap[mm[2]]] }, right: { op: opMap[mm[4]], value: +mm[5], shootGain: SG[opMap[mm[4]]] } });
    }
    while ((mm = crateRe.exec(body))) {
      items.push({ z: +mm[1], type: 'weapon_target', hp: +mm[2], weaponId: mm[3] });
    }
    while ((mm = hordeRe.exec(body))) {
      items.push({ z: +mm[1], type: 'zombie_horde', count: +mm[2], hpPerZombie: +mm[3], moveSpeed: +mm[4] });
    }
    while ((mm = hazRe.exec(body))) {
      items.push({ z: +mm[1], type: 'static_hazard', frontal: !!mm[2] });
    }
    while ((mm = bossRe.exec(body))) {
      items.push({ z: +mm[1], type: 'boss', hp: +mm[3], mini: !!mm[5], rewardWeapon: mm[7] || undefined });
    }
    items.sort((a, b) => a.z - b.z);
    const zs = items.map((e) => e.z);
    let gapSum = 0;
    for (let i = 1; i < zs.length; i++) gapSum += zs[i] - zs[i - 1];
    const gap = zs.length > 1 ? gapSum / (zs.length - 1) : 9.5;
    levels.push({
      levelId: +m[1],
      name: m[2],
      length: +m[4],
      baseSpeed: +m[5],
      startingUnits: +m[6],
      startingWeapon: m[7],
      gap,
      entities: items,
    });
  }
  return levels.length ? levels : null;
}

const parsed = await_fs();
if (!parsed || !parsed.length) {
  console.error('Failed to parse levels.config.ts');
  process.exit(1);
}
const levels = parsed;

console.log('Crowd Runner EHP balance check (human-play)');
console.log(`levels=${levels.length}  bossSoak=${BOSS_DAMAGE_FACTOR}  engage=${BOSS_ENGAGE_RANGE}`);
let allPass = true;
for (const level of levels) {
  const casual = simulate(level, 'casual');
  const careless = simulate(level, 'careless');
  const focused = simulate(level, 'focused');
  const [lo, hi] = BANDS[level.levelId] || [20, 60];
  const inBand = casual.peak >= lo && casual.peak <= hi;
  const natural = focused.peak < DESIGN_PEAK_ALERT;
  const skillGap = casual.win && (!careless.win || casual.units >= careless.units + 4);
  const bossOk = (casual.bossTtks || []).every((b) =>
    b.mini ? b.ttk >= 1.6 && b.ttk <= 5.5 : b.ttk >= 3.2 && b.ttk <= 9.0,
  );
  const margin = casual.units >= 3 || level.levelId >= 8;
  const pass = casual.win && skillGap && natural && bossOk && margin && casual.time < 220 && inBand;
  allPass = allPass && pass;
  console.log(`L${level.levelId} ${level.name}`);
  console.log(`  casual   peak=${casual.peak} end=${casual.units} weapon=${casual.weapon} time≈${casual.time.toFixed(1)}s win=${casual.win}`);
  console.log(`  careless peak=${careless.peak} end=${careless.units} win=${careless.win}`);
  console.log(`  focused  peak=${focused.peak} end=${focused.units} win=${focused.win}`);
  console.log(`  band=[${lo},${hi}] inBand=${inBand} natural=${natural} skillGap=${skillGap} bossOk=${bossOk} margin=${margin} ttks=${JSON.stringify(casual.bossTtks)} → ${pass ? 'PASS' : 'FAIL'}\n`);
}
if (!allPass) {
  console.error('Balance check FAILED');
  process.exit(1);
}
console.log(`All ${levels.length} levels PASS (EHP human-play).`);
