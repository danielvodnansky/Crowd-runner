/**
 * Tune levels against the real Simulation playtest (not the abstract SRC model).
 * Fat remaining armies get denser, tankier late hordes. Steer losses get a small ease.
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const path = resolve(__dirname, '../src/game/levels.config.ts');

function check(id) {
  const r = spawnSync('npx', ['--yes', 'tsx', resolve(__dirname, 'playtest-sim.mjs'), String(id)], {
    encoding: 'utf8',
    cwd: resolve(__dirname, '..'),
  });
  const line = ((r.stdout || '') + (r.stderr || '')).split('\n').find((l) => l.startsWith(`L${id} `)) || '';
  const m = line.match(/straight=(\w+)\/(-?\d+) steer=(\w+)\/(-?\d+) peak=(\d+)/);
  return {
    line,
    straightPhase: m?.[1],
    straightUnits: m ? +m[2] : 0,
    steerPhase: m?.[3],
    steerUnits: m ? +m[4] : 0,
    peak: m ? +m[5] : 0,
    pass: /→ PASS/.test(line),
  };
}

function patch(src, id, fn) {
  return src.replace(new RegExp(`(levelId: ${id},[\\s\\S]*?\\n    \\],)`), (b) => fn(b));
}

function scaleHordes(block, countMul, hpAdd, hpCap, countCap) {
  let i = 0;
  const hordes = (block.match(/type: 'zombie_horde'/g) || []).length;
  return block.replace(
    /\{ type: 'zombie_horde', z: ([0-9.]+), x: ([^}]+), count: (\d+), hpPerZombie: (\d+)/g,
    (all, z, x, count, hp) => {
      i++;
      const late = i > Math.max(1, hordes - 3);
      const cMul = late ? countMul * 1.08 : countMul;
      const nextC = Math.min(countCap, Math.max(8, Math.round(+count * cMul)));
      const nextHp = Math.min(hpCap, +hp + (late ? hpAdd + 1 : hpAdd));
      return `{ type: 'zombie_horde', z: ${z}, x: ${x}, count: ${nextC}, hpPerZombie: ${nextHp}`;
    },
  );
}

for (let iter = 0; iter < 14; iter++) {
  let all = true;
  let src = readFileSync(path, 'utf8');
  console.log(`--- iter ${iter} ---`);
  for (let id = 1; id <= 20; id++) {
    const r = check(id);
    console.log(r.line || `L${id} no output`);
    if (r.pass) continue;
    all = false;
    src = patch(src, id, (block) => {
      let next = block;
      const steerLost = r.steerPhase !== 'won';
      const steerFat = r.steerPhase === 'won' && r.steerUnits > 26;
      const straightEasy = r.straightPhase === 'won' && r.straightUnits > 3;
      if (steerLost) {
        next = scaleHordes(next, 0.92, -1, 48, 180);
        next = next.replace(/startingUnits: (\d+)/, (_, n) => `startingUnits: ${Math.min(18, +n + 1)}`);
      } else if (steerFat) {
        const extra = Math.max(4, r.steerUnits - 18);
        const countMul = 1.12 + Math.min(0.28, extra / 120);
        const hpAdd = extra > 20 ? 3 : 2;
        next = scaleHordes(next, countMul, hpAdd, 48, 180);
      }
      if (straightEasy) {
        next = scaleHordes(next, 1.1, 1, 48, 190);
      }
      return next;
    });
  }
  writeFileSync(path, src);
  if (all) {
    console.log('All 20 real-sim levels PASS');
    process.exit(0);
  }
}
console.error('Real-sim tuner did not converge');
process.exit(1);
