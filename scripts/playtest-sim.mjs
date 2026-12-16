/**
 * Real Simulation playtest: straight dx=0 vs steer AI that picks better gates and dodges.
 */
import { pathToFileURL } from 'url';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const { Simulation } = await import(pathToFileURL(resolve(__dirname, '../src/game/Simulation.ts')).href);

function apply(u, op, v) {
  if (op === 'add') return u + v;
  if (op === 'multiply') return Math.floor(u * v);
  if (op === 'subtract') return u - v;
  if (op === 'divide') return Math.floor(u / Math.max(1, v));
  return u;
}

export async function runLevel(levelId, mode) {
  rng = 1;
  const sim = new Simulation();
  sim.loadLevel(levelId);
  sim.start();
  const dt = 1 / 30;
  let t = 0;
  let peak = sim.snapshot().squad.unitCount;
  while (sim.phase === 'playing' && t < 100) {
    let dx = 0;
    if (mode === 'steer') {
      const snap = sim.snapshot();
      const z = snap.squad.z;
      const slam = snap.entities.find(
        (e) =>
          e.kind === 'boss' &&
          e.alive &&
          e.slamX != null &&
          e.z - z < 12 &&
          e.z - z > -0.4 &&
          Math.abs(snap.squad.x - e.slamX) < 2.4,
      );
      const upcoming = snap.entities
        .filter((e) => (e.kind === 'gate' && !e.triggered) || e.kind === 'hazard' || (e.kind === 'weapon' && e.alive))
        .filter((e) => e.z > z - 0.4 && e.z < z + 28)
        .sort((a, b) => a.z - b.z)[0];
      let targetX = snap.squad.x;
      if (slam) {
        targetX = slam.slamX >= 0 ? -2.8 : 2.8;
      } else if (upcoming?.kind === 'gate') {
        const lu = apply(snap.squad.unitCount, upcoming.left.op, upcoming.left.value);
        const ru = apply(snap.squad.unitCount, upcoming.right.op, upcoming.right.value);
        targetX = lu >= ru ? 2.7 : -2.7;
      } else if (upcoming?.kind === 'hazard') {
        targetX = upcoming.x >= 0 ? -2.9 : 2.9;
      } else if (upcoming?.kind === 'weapon') {
        targetX = upcoming.x;
      }
      dx = Math.max(-0.7, Math.min(0.7, (targetX - snap.squad.x) * 0.42));
    }
    sim.tick(dt, dx);
    peak = Math.max(peak, sim.snapshot().squad.unitCount);
    t += dt;
  }
  const snap = sim.snapshot();
  return { phase: snap.phase, units: snap.squad.unitCount, peak, t };
}

// Deterministic pellet spread so retunes are comparable.
let rng = 1;
Math.random = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};

const ids = process.argv.slice(2).map(Number).filter(Boolean);
const list = ids.length ? ids : Array.from({ length: 20 }, (_, i) => i + 1);
let ok = true;
for (const id of list) {
  const straight = await runLevel(id, 'straight');
  const steer = await runLevel(id, 'steer');
  const straightBad = straight.phase === 'won' && straight.units > 3;
  // Steering must clear. Early levels stay contested: a straight run still loses,
  // and a steer clear should not finish with a huge untouched army.
  const earlyCap = id <= 2 ? 48 : 56;
  const steerOk = steer.phase === 'won' && steer.units >= 12 && steer.units <= earlyCap;
  const pass = !straightBad && steerOk;
  ok = ok && pass;
  console.log(
    `L${id} straight=${straight.phase}/${straight.units} steer=${steer.phase}/${steer.units} peak=${steer.peak} → ${pass ? 'PASS' : 'FAIL'}`,
  );
}
if (!ok) process.exit(1);
console.log('Real-sim playtest PASS');
