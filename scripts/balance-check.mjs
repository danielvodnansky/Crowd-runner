/**
 * Average Player Curve (APC) balance check
 *
 * Calibrated from continuous-time Boot Camp average-player simulation.
 * Parses src/game/levels.config.ts so authoring stays the source of truth.
 *
 * Pass when average player wins with margin; careless loses; peaks stay natural.
 * Mini bosses must die in the pass-through window (they do not block movement).
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const BOSS_DAMAGE_FACTOR = 0.85;
const BOSS_ENGAGE_RANGE = 20;
const HORDE_ENGAGE = 12;
const DESIGN_PEAK_ALERT = 80;

const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0 },
  smg: { damage: 11, fireRate: 2.4 },
  assault_rifle: { damage: 32, fireRate: 1.35 },
  shotgun: { damage: 48, fireRate: 0.85 },
  laser: { damage: 22, fireRate: 4.2 },
};
const SG = { add: 0.16, multiply: 0.01, subtract: 0.34, divide: 0.08 };
const BANDS = Object.fromEntries(
  Array.from({ length: 10 }, (_, i) => {
    const id = i + 1;
    return [id, [18 + id * 2, 50 + id * 3]];
  }),
);

const PROFILES = {
  average: { aim: 0.35, takeMul: 0.55, betterGate: 0.65, hazardChips: 1, bossChip: 0.4, shooters: 8, hitFrac: 0.4 },
  careless: { aim: 0.1, takeMul: 0.15, betterGate: 0.25, hazardChips: 99, bossChip: 1.0, shooters: 6, hitFrac: 0.25 },
};

function dps(units, weaponId) {
  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  return Math.max(1, units) * w.damage * w.fireRate;
}
function floorArmy(n) { return Math.max(1, Math.floor(n)); }
function applyGate(units, op, value) {
  switch (op) {
    case 'add': return floorArmy(units + Math.round(value));
    case 'multiply': return floorArmy(Math.floor(units * value));
    case 'subtract': return floorArmy(units - Math.round(value));
    case 'divide': return floorArmy(Math.floor(units / Math.max(1, value)));
    default: return floorArmy(units);
  }
}
function growSide(side, units, weaponId, aimTime, profile) {
  const s = { ...side };
  const gain = s.shootGain ?? SG[s.op] ?? 0.16;
  const fr = (WEAPONS[weaponId] || WEAPONS.pistol).fireRate;
  const hits = fr * Math.min(units, profile.shooters) * profile.hitFrac * aimTime;
  if (s.op === 'add') s.value += Math.min(1.5, hits * gain);
  else if (s.op === 'multiply') { /* avg rarely farms mul */ }
  else if (s.op === 'subtract') {
    s.value = Math.max(0, s.value - Math.min(2, hits * gain));
    if (s.value <= 0) { s.op = 'add'; s.value = 1; }
  } else if (s.op === 'divide') {
    s.value = Math.max(1, s.value - Math.min(0.5, hits * gain));
    if (s.value <= 1.05) { s.op = 'add'; s.value = 2; }
  }
  return s;
}
function chooseGate(units, left, right, weaponId, gap, speed, profile) {
  const aimTime = (gap / speed) * profile.aim;
  const L = growSide(left, units, weaponId, aimTime, profile);
  const R = growSide(right, units, weaponId, aimTime, profile);
  const lu = applyGate(units, L.op, L.value);
  const ru = applyGate(units, R.op, R.value);
  if (L.op === 'multiply' || R.op === 'multiply') {
    const mulU = L.op === 'multiply' ? lu : ru;
    const addU = L.op === 'multiply' ? ru : lu;
    return floorArmy(profile.takeMul * mulU + (1 - profile.takeMul) * addU);
  }
  const better = Math.max(lu, ru);
  const worse = Math.min(lu, ru);
  return floorArmy(profile.betterGate * better + (1 - profile.betterGate) * worse);
}

function simulate(level, profileName) {
  const profile = PROFILES[profileName];
  const speed = level.baseSpeed;
  let units = level.startingUnits;
  let weapon = level.startingWeapon;
  let z = 0;
  let t = 0;
  const dt = 0.05;
  let peak = units;
  const bossTtks = [];
  let hazChips = 0;

  const ents = level.entities.map((e) => {
    const x = { ...e };
    if (e.type === 'zombie_horde') Object.assign(x, { rem: e.count, hz: e.z, alive: true });
    if (e.type === 'boss') Object.assign(x, { hpLeft: e.hp, alive: true, chip: 0, engageT: 0 });
    if (e.type === 'weapon_target') Object.assign(x, { hpLeft: e.hp, alive: true });
    if (e.type === 'gate_pair') x.done = false;
    if (e.type === 'static_hazard') x.done = false;
    return x;
  });

  while (z < level.length && units >= 1 && t < 90) {
    t += dt;
    const blocked = ents.some(
      (e) => e.type === 'boss' && e.alive && !e.mini && e.z - z < 6 && e.z - z > -1,
    );
    const spd = blocked ? speed * 0.15 : speed;
    z += spd * dt;
    const cur = dps(units, weapon);

    for (const e of ents) {
      if (e.type !== 'gate_pair' || e.done) continue;
      if (z >= e.z) {
        let prev = 0;
        for (const o of ents) {
          if (o === e) break;
          if (['gate_pair', 'zombie_horde', 'boss', 'weapon_target', 'static_hazard'].includes(o.type)) prev = o.z;
        }
        units = chooseGate(units, e.left, e.right, weapon, Math.max(0.5, e.z - prev), speed, profile);
        peak = Math.max(peak, units);
        e.done = true;
      }
    }

    for (const e of ents) {
      if (e.type !== 'zombie_horde' || !e.alive) continue;
      let dist = e.hz - z;
      if (e.hz > z - 1.5) e.hz -= e.moveSpeed * (dist < 40 ? 1.35 : 1) * dt;
      dist = e.hz - z;
      if (dist <= HORDE_ENGAGE && dist >= -0.5 && e.rem > 0) {
        e.rem -= Math.min(e.rem, (cur * dt) / Math.max(1, e.hpPerZombie));
        if (e.rem <= 0.01) { e.alive = false; e.rem = 0; }
      }
      if (e.alive && e.hz - z < 0.85 && e.hz - z > -0.6) {
        units = Math.max(0, units - Math.ceil(e.rem));
        e.alive = false; e.rem = 0;
        if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'horde' };
      }
    }

    for (const e of ents) {
      if (e.type !== 'weapon_target' || !e.alive) continue;
      if (e.z - z <= 22 && e.z - z >= -0.5) {
        e.hpLeft -= cur * dt;
        if (e.hpLeft <= 0) { e.alive = false; weapon = e.weaponId; }
      }
    }

    for (const e of ents) {
      if (e.type !== 'static_hazard' || e.done) continue;
      if (Math.abs(z - e.z) < 0.85) {
        e.done = true;
        if (e.frontal) {
          if (profileName === 'careless') {
            return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'hazard' };
          }
          continue;
        }
        if (hazChips < profile.hazardChips) {
          const loss = Math.max(1, Math.ceil(units * (profileName === 'careless' ? 0.22 : 0.14)));
          units = Math.max(0, units - loss);
          hazChips += 1;
          if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'hazard' };
        }
      }
    }

    for (const e of ents) {
      if (e.type !== 'boss' || !e.alive) continue;
      const dist = e.z - z;
      if (dist <= BOSS_ENGAGE_RANGE && dist >= -0.5) {
        if (e.engageT === 0) e.engageT = t;
        e.hpLeft -= cur * BOSS_DAMAGE_FACTOR * dt;
        e.chip += dt;
        if (e.chip >= 0.75) {
          e.chip = 0;
          const loss = Math.max(1, Math.floor(units * 0.18 * profile.bossChip));
          units = Math.max(0, units - loss);
          if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'boss_chip' };
        }
        if (e.hpLeft <= 0) {
          e.alive = false;
          bossTtks.push({ mini: !!e.mini, ttk: t - e.engageT });
          if (e.rewardWeapon) weapon = e.rewardWeapon;
        }
      }
    }
  }

  const finalsAlive = ents.some((e) => e.type === 'boss' && !e.mini && e.alive);
  const minisAlive = ents.filter((e) => e.type === 'boss' && e.mini && e.alive).length;
  const win = !finalsAlive && minisAlive === 0 && units >= 1;
  return {
    win,
    units,
    peak,
    weapon,
    time: t,
    bossTtks,
    reason: win ? 'ok' : minisAlive ? 'mini_alive' : finalsAlive ? 'final_alive' : 'dead',
  };
}

function parseLevels() {
  const path = resolve(__dirname, '../src/game/levels.config.ts');
  if (!existsSync(path)) return null;
  const src = readFileSync(path, 'utf8');
  const levels = [];
  const levelRe =
    /levelId: (\d+),\s*name: '([^']+)',\s*gimmick: '([^']*)',\s*length: (\d+),\s*baseSpeed: ([0-9.]+),\s*startingUnits: (\d+),\s*startingWeapon: '([^']+)',[\s\S]*?entities: \[([\s\S]*?)\n    \],/g;
  let m;
  const opMap = { add: 'add', mul: 'multiply', sub: 'subtract', div: 'divide' };
  while ((m = levelRe.exec(src))) {
    const body = m[8];
    const items = [];
    let mm;
    const gateRe =
      /\{ type: 'gate_pair', z: ([0-9.]+), left: (add|mul|sub|div)\(([^)]+)\), right: (add|mul|sub|div)\(([^)]+)\) \}/g;
    while ((mm = gateRe.exec(body))) {
      items.push({
        z: +mm[1],
        type: 'gate_pair',
        left: { op: opMap[mm[2]], value: +mm[3], shootGain: SG[opMap[mm[2]]] },
        right: { op: opMap[mm[4]], value: +mm[5], shootGain: SG[opMap[mm[4]]] },
      });
    }
    const crateRe =
      /\{ type: 'weapon_target', z: ([0-9.]+), x: [^,]+, hp: (\d+), weaponId: '([^']+)' \}/g;
    while ((mm = crateRe.exec(body))) {
      items.push({ z: +mm[1], type: 'weapon_target', hp: +mm[2], weaponId: mm[3] });
    }
    const hordeRe =
      /\{ type: 'zombie_horde', z: ([0-9.]+), x: [^,]+, count: (\d+), hpPerZombie: (\d+), moveSpeed: ([0-9.]+), mix: '[^']+' \}/g;
    while ((mm = hordeRe.exec(body))) {
      items.push({ z: +mm[1], type: 'zombie_horde', count: +mm[2], hpPerZombie: +mm[3], moveSpeed: +mm[4] });
    }
    const hazRe =
      /\{ type: 'static_hazard', z: ([0-9.]+), x: [^,]+, width: [^,]+, subtype: '[^']+'(, frontal: true)? \}/g;
    while ((mm = hazRe.exec(body))) {
      items.push({ z: +mm[1], type: 'static_hazard', frontal: !!mm[2] });
    }
    const bossRe =
      /\{\s*type: 'boss',\s*z: ([0-9.]+),\s*name: '([^']+)',\s*hp: (\d+),\s*size: ([0-9.]+),\s*(mini: true,\s*)?(rewardWeapon: '([^']+)',\s*)?attack: '([^']+)',\s*\}/g;
    while ((mm = bossRe.exec(body))) {
      items.push({ z: +mm[1], type: 'boss', hp: +mm[3], mini: !!mm[5], rewardWeapon: mm[7] || undefined });
    }
    items.sort((a, b) => a.z - b.z);
    const zs = items.map((e) => e.z);
    let gapSum = 0;
    for (let i = 1; i < zs.length; i++) gapSum += zs[i] - zs[i - 1];
    levels.push({
      levelId: +m[1], name: m[2], length: +m[4], baseSpeed: +m[5],
      startingUnits: +m[6], startingWeapon: m[7],
      gap: zs.length > 1 ? gapSum / (zs.length - 1) : 9.5,
      entities: items,
    });
  }
  return levels.length ? levels : null;
}

const levels = parseLevels();
if (!levels) { console.error('Failed to parse levels.config.ts'); process.exit(1); }

console.log('Crowd Runner APC balance check (average-player)');
console.log(`levels=${levels.length}  soak=${BOSS_DAMAGE_FACTOR}  engage=${BOSS_ENGAGE_RANGE}`);
let allPass = true;
for (const level of levels) {
  const avg = simulate(level, 'average');
  const careless = simulate(level, 'careless');
  const [lo, hi] = BANDS[level.levelId] || [20, 60];
  const inBand = avg.peak >= lo && avg.peak <= hi;
  const natural = avg.peak < DESIGN_PEAK_ALERT;
  const skillGap = avg.win && !careless.win;
  const minisOk = (avg.bossTtks || []).filter((b) => b.mini).every((b) => b.ttk > 0 && b.ttk <= 3.2);
  const finalsOk = (avg.bossTtks || []).filter((b) => !b.mini).every((b) => b.ttk >= 2.0 && b.ttk <= 8.0);
  const margin = avg.units >= 6;
  const pass = avg.win && skillGap && natural && minisOk && finalsOk && margin && avg.time < 240;
  allPass = allPass && pass;
  console.log(`L${level.levelId} ${level.name}`);
  console.log(`  average  peak=${avg.peak} end=${avg.units} weapon=${avg.weapon} time≈${avg.time.toFixed(1)}s win=${avg.win} reason=${avg.reason}`);
  console.log(`  careless peak=${careless.peak} end=${careless.units} win=${careless.win}`);
  console.log(`  band=[${lo},${hi}] inBand=${inBand} natural=${natural} skillGap=${skillGap} minisOk=${minisOk} finalsOk=${finalsOk} margin=${margin} ttks=${JSON.stringify(avg.bossTtks)} → ${pass ? 'PASS' : 'FAIL'}\n`);
}
if (!allPass) { console.error('Balance check FAILED'); process.exit(1); }
console.log(`All ${levels.length} levels PASS (APC average-player).`);
