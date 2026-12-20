/**
 * Boss hit counter must fall with HP and must not climb when the army shrinks.
 */
import { bossHitsRemaining, damagePerHit } from '../src/game/Weapons.ts';

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL', msg);
    process.exitCode = 1;
  } else {
    console.log('PASS', msg);
  }
}

const weapon = 'laser';
let basis = 0;
let shown;
const sequence = [];
const fight = [
  { hp: 900, units: 40 },
  { hp: 700, units: 40 },
  { hp: 700, units: 18 },
  { hp: 420, units: 12 },
  { hp: 80, units: 8 },
  { hp: 0, units: 8 },
];

for (const step of fight) {
  const next = bossHitsRemaining(step.hp, step.units, weapon, basis, shown);
  basis = next.basis;
  shown = next.hits;
  sequence.push(next.hits);
}

assert(sequence[0] === Math.ceil(900 / damagePerHit(40, weapon)), 'opening count matches current volley');
assert(sequence[1] < sequence[0], 'count falls as HP falls');
assert(sequence[2] <= sequence[1], 'count does not climb when the army shrinks');
assert(sequence[3] <= sequence[2], 'count keeps falling after more damage');
assert(sequence[4] >= 1 && sequence[4] <= sequence[3], 'count stays positive until death');
assert(sequence[5] === 0, 'count reaches 0 when the boss is dead');
for (let i = 1; i < sequence.length; i++) {
  assert(sequence[i] <= sequence[i - 1], `step ${i} only decreases`);
}

if (!process.exitCode) console.log('All boss-hit tests PASS.');
