/**
 * Steer-Required Curve (SRC) balance check — 20 levels.
 * Zombies hold Z. Straight (left / no dodge) should lose or barely live.
 * Steer wins with a tight remaining army. Bosses are multi-hit.
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BOSS_DAMAGE_FACTOR = 0.36;
const BOSS_ENGAGE_RANGE = 20;
const HORDE_ENGAGE = 12;
const MINI_SPEED_MUL = 0.28;
const FINAL_SPEED_MUL = 0.15;
const MINI_HOLD_RANGE = 8;
const DESIGN_PEAK_ALERT = 48;
const WEAPONS = {
  pistol: { damage: 14, fireRate: 1.0 },
  smg: { damage: 11, fireRate: 2.4 },
  assault_rifle: { damage: 32, fireRate: 1.35 },
  shotgun: { damage: 48, fireRate: 0.85 },
  laser: { damage: 22, fireRate: 4.2 },
};
const SG = { add: 0.035, multiply: 0.0022, subtract: 0.07, divide: 0.018 };
const PROFILES = {
  steer: { aim: 0.48, takeMul: 0.9, betterGate: 0.94, hazardChips: 0.35, bossChip: 0.16, shooters: 10, hitFrac: 0.4, pick: 'better', dodge: true },
  straight: { aim: 0.22, takeMul: 0.0, betterGate: 0.0, hazardChips: 99, bossChip: 1.0, shooters: 7, hitFrac: 0.28, pick: 'left', dodge: false },
};

function dps(units, weaponId) {
  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  return Math.max(1, units) * w.damage * w.fireRate;
}
function volley(units, weaponId) {
  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  return Math.max(1, units) * w.damage;
}
function floorArmy(n) { return Math.max(1, Math.floor(n)); }
function applyGate(units, op, value) {
  switch (op) {
    case 'add': return floorArmy(units + Math.round(value));
    case 'multiply': return floorArmy(Math.floor(units * value));
    case 'subtract': return Math.max(0, units - Math.round(value));
    case 'divide': return floorArmy(Math.floor(units / Math.max(1, value)));
    default: return floorArmy(units);
  }
}
function growSide(side, units, weaponId, aimTime, profile) {
  const s = { ...side };
  const gain = s.shootGain ?? SG[s.op] ?? 0.035;
  const fr = (WEAPONS[weaponId] || WEAPONS.pistol).fireRate;
  const hits = fr * Math.min(units, profile.shooters) * profile.hitFrac * aimTime;
  if (s.op === 'add') s.value += Math.min(0.55, hits * gain);
  else if (s.op === 'subtract') {
    s.value = Math.max(0, s.value - Math.min(0.7, hits * gain));
    if (s.value <= 0) { s.op = 'add'; s.value = 1; }
  } else if (s.op === 'divide') {
    s.value = Math.max(1, s.value - Math.min(0.2, hits * gain));
    if (s.value <= 1.05) { s.op = 'add'; s.value = 2; }
  } else if (s.op === 'multiply') {
    s.value += Math.min(0.08, hits * gain);
  }
  return s;
}
function chooseGate(units, left, right, weaponId, gap, speed, profile) {
  const aimTime = (gap / speed) * profile.aim;
  if (profile.pick === 'left') {
    const L = growSide(left, units, weaponId, aimTime, profile);
    return applyGate(units, L.op, L.value);
  }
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
  const speed = level.baseSpeed * 0.9;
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

  while (z < level.length && units >= 1 && t < 180) {
    t += dt;
    let speedMul = 1;
    for (const e of ents) {
      if (e.type !== 'boss' || !e.alive) continue;
      const dist = e.z - z;
      if (e.mini && dist < MINI_HOLD_RANGE && dist > -1.2) speedMul = Math.min(speedMul, MINI_SPEED_MUL);
      if (!e.mini && dist < 6 && dist > -1) speedMul = Math.min(speedMul, FINAL_SPEED_MUL);
    }
    z += speed * speedMul * dt;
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
        if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'gate', finalHits: 0 };
      }
    }

    for (const e of ents) {
      if (e.type !== 'zombie_horde' || !e.alive) continue;
      // Stationary packs — army closes at run speed
      const dist = e.hz - z;
      if (dist <= HORDE_ENGAGE && dist >= -0.5 && e.rem > 0) {
        e.rem -= Math.min(e.rem, (cur * dt) / Math.max(1, e.hpPerZombie));
        if (e.rem <= 0.01) { e.alive = false; e.rem = 0; }
      }
      if (e.alive && e.hz - z < 0.85 && e.hz - z > -0.6) {
        units = Math.max(0, units - Math.ceil(e.rem));
        e.alive = false; e.rem = 0;
        if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'horde', finalHits: 0 };
      }
    }

    for (const e of ents) {
      if (e.type !== 'weapon_target' || !e.alive) continue;
      // Offset crates: straight often misses (center fire)
      if (profile.pick === 'straight' || profileName === 'straight') {
        if (Math.abs(e.x ?? 0) > 1.2) continue;
      }
      if (e.z - z <= 22 && e.z - z >= -0.5) {
        e.hpLeft -= cur * dt;
        if (e.hpLeft <= 0) { e.alive = false; weapon = e.weaponId; }
      }
    }

    for (const e of ents) {
      if (e.type !== 'static_hazard' || e.done) continue;
      if (Math.abs(z - e.z) < 0.85) {
        e.done = true;
        if (profile.dodge && Math.abs(e.x ?? 0) < 2.2) continue; // steer around center traps
        if (e.frontal) {
          if (profileName === 'straight') return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'hazard', finalHits: 0 };
          continue;
        }
        if (hazChips < profile.hazardChips) {
          units = Math.max(0, units - Math.max(1, Math.ceil(units * (profileName === 'straight' ? 0.28 : 0.12))));
          hazChips += 1;
          if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'hazard', finalHits: 0 };
        }
      }
    }

    for (const e of ents) {
      if (e.type !== 'boss' || !e.alive) continue;
      const dist = e.z - z;
      if (dist <= BOSS_ENGAGE_RANGE && dist >= -0.5) {
        if (!e.engageT) e.engageT = t;
        e.hpLeft -= cur * BOSS_DAMAGE_FACTOR * dt;
        e.chip += dt;
        if (e.chip >= 0.75) {
          e.chip = 0;
          const loss = Math.max(1, Math.floor(units * 0.12 * profile.bossChip));
          units = Math.max(0, units - loss);
          if (units < 1) return { win: false, units: 0, peak, weapon, time: t, bossTtks, reason: 'boss_chip', finalHits: 0 };
        }
        if (e.hpLeft <= 0) {
          e.alive = false;
          const ttk = t - e.engageT;
          const hits = Math.max(1, Math.ceil((e.hp / BOSS_DAMAGE_FACTOR) / Math.max(1, volley(units, weapon))));
          bossTtks.push({ mini: !!e.mini, ttk, hits });
          if (e.rewardWeapon) weapon = e.rewardWeapon;
        }
      }
    }
  }

  const finalsAlive = ents.some((e) => e.type === 'boss' && !e.mini && e.alive);
  const minisAlive = ents.filter((e) => e.type === 'boss' && e.mini && e.alive).length;
  const win = !finalsAlive && minisAlive === 0 && units >= 1;
  const finalBoss = level.entities.find((e) => e.type === 'boss' && !e.mini);
  const finalHits = finalBoss
    ? Math.max(1, Math.ceil((finalBoss.hp / BOSS_DAMAGE_FACTOR) / Math.max(1, volley(Math.max(units, 1), weapon))))
    : 0;
  return {
    win, units, peak, weapon, time: t, bossTtks, finalHits,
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
    const gateRe = /\{ type: 'gate_pair', z: ([0-9.]+), left: (add|mul|sub|div)\(([^)]+)\), right: (add|mul|sub|div)\(([^)]+)\) \}/g;
    while ((mm = gateRe.exec(body))) {
      items.push({
        z: +mm[1], type: 'gate_pair',
        left: { op: opMap[mm[2]], value: +mm[3], shootGain: SG[opMap[mm[2]]] },
        right: { op: opMap[mm[4]], value: +mm[5], shootGain: SG[opMap[mm[4]]] },
      });
    }
    const crateRe = /\{ type: 'weapon_target', z: ([0-9.]+), x: ([^,]+), hp: (\d+), weaponId: '([^']+)' \}/g;
    while ((mm = crateRe.exec(body))) items.push({ z: +mm[1], type: 'weapon_target', x: +mm[2], hp: +mm[3], weaponId: mm[4] });
    const hordeRe = /\{ type: 'zombie_horde', z: ([0-9.]+), x: [^,]+, count: (\d+), hpPerZombie: (\d+), moveSpeed: ([0-9.]+), mix: '[^']+' \}/g;
    while ((mm = hordeRe.exec(body))) items.push({ z: +mm[1], type: 'zombie_horde', count: +mm[2], hpPerZombie: +mm[3], moveSpeed: +mm[4] });
    const hazRe = /\{ type: 'static_hazard', z: ([0-9.]+), x: ([^,]+), width: [^,]+, subtype: '[^']+'(, frontal: true)? \}/g;
    while ((mm = hazRe.exec(body))) items.push({ z: +mm[1], type: 'static_hazard', x: +mm[2], frontal: !!mm[3] });
    const bossRe = /\{\s*type: 'boss',\s*z: ([0-9.]+),\s*name: '([^']+)',\s*hp: (\d+),\s*size: ([0-9.]+),\s*(mini: true,\s*)?(rewardWeapon: '([^']+)',\s*)?attack: '([^']+)',\s*\}/g;
    while ((mm = bossRe.exec(body))) items.push({ z: +mm[1], type: 'boss', hp: +mm[3], mini: !!mm[5], rewardWeapon: mm[7] || undefined });
    items.sort((a, b) => a.z - b.z);
    levels.push({
      levelId: +m[1], name: m[2], length: +m[4], baseSpeed: +m[5],
      startingUnits: +m[6], startingWeapon: m[7],
      entities: items,
    });
  }
  return levels.length ? levels : null;
}

const levels = parseLevels();
if (!levels) { console.error('Failed to parse levels.config.ts'); process.exit(1); }

console.log('Crowd Runner SRC balance check (steer vs straight)');
console.log(`levels=${levels.length}  soak=${BOSS_DAMAGE_FACTOR}  zombies=hold-Z`);
let allPass = true;
for (const level of levels) {
  const steer = simulate(level, 'steer');
  const straight = simulate(level, 'straight');
  const nBoss = level.entities.filter((e) => e.type === 'boss').length;
  const natural = steer.peak <= DESIGN_PEAK_ALERT;
  const straightFails = !straight.win || straight.units <= 3;
  const skillGap = steer.win && straightFails;
  const bossesOk = steer.bossTtks.length === nBoss
    && steer.bossTtks.filter((b) => b.mini).every((b) => b.ttk >= 1.8 && b.ttk <= 8.0)
    && steer.bossTtks.filter((b) => !b.mini).every((b) => b.ttk >= 3.8 && b.ttk <= 16)
    && steer.bossTtks.filter((b) => !b.mini).every((b) => b.hits >= 6);
  const margin = steer.units >= 4 && steer.units <= 24;
  const pass = steer.win && skillGap && natural && bossesOk && margin && steer.time < 260;
  allPass = allPass && pass;
  console.log(`L${level.levelId} ${level.name}`);
  console.log(`  steer     peak=${steer.peak} end=${steer.units} time≈${steer.time.toFixed(1)}s win=${steer.win} finalHits≈${steer.finalHits}`);
  console.log(`  straight  win=${straight.win} end=${straight.units} reason=${straight.reason}`);
  console.log(`  bossesOk=${bossesOk} margin=${margin} ttks=${JSON.stringify(steer.bossTtks)} → ${pass ? 'PASS' : 'FAIL'}\n`);
}
if (!allPass) { console.error('Balance check FAILED'); process.exit(1); }
console.log(`All ${levels.length} levels PASS (SRC: steer wins, straight fails/barely).`);
