import './styles.css';
import { LANE_WIDTH } from './game/config';
import { Input } from './game/Input';
import { Simulation } from './game/Simulation';
import { Renderer } from './game/Renderer';
import { LEVELS } from './game/levels.config';
import {
  loadProgress,
  loadSensitivity,
  markWin,
  saveSensitivity,
} from './game/Progress';

const root = document.getElementById('game-root')!;
const menu = document.getElementById('menu')!;
const overlay = document.getElementById('overlay')!;
const overlayTitle = document.getElementById('overlay-title')!;
const overlayMsg = document.getElementById('overlay-msg')!;
const hud = document.getElementById('hud')!;
const hudLevel = document.getElementById('hud-level')!;
const hudWeapon = document.getElementById('hud-weapon')!;
const hudDps = document.getElementById('hud-dps')!;
const hudProgress = document.getElementById('hud-progress')!;
const hint = document.getElementById('hint')!;
const levelList = document.getElementById('level-list')!;
const sensSlider = document.getElementById('sens-slider') as HTMLInputElement;
const sensVal = document.getElementById('sens-val')!;

const sim = new Simulation();
const input = new Input();
const renderer = new Renderer(root);
input.attach(root);

let currentLevel = 1;
let running = false;
let hintTimer = 0;

function refreshMenu() {
  const progress = loadProgress();
  levelList.innerHTML = '';
  for (const lvl of LEVELS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const locked = lvl.levelId > progress.unlocked;
    btn.disabled = locked;
    const best = progress.best[lvl.levelId];
    btn.innerHTML = `<span>L${lvl.levelId} · ${lvl.name}</span><span class="meta">${
      locked ? 'Zamčeno' : `${lvl.gimmick}${best ? ` · best ${best}` : ''}`
    }</span>`;
    btn.addEventListener('click', () => startLevel(lvl.levelId));
    levelList.appendChild(btn);
  }
}

function startLevel(id: number) {
  currentLevel = id;
  sim.loadLevel(id);
  sim.start();
  menu.classList.add('hidden');
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
  hint.classList.remove('hidden');
  hintTimer = 2.5;
  running = true;
  input.reset();
  renderer.setTheme(sim.level.theme.sky, sim.level.theme.ground);
  renderer.syncLevelLength(sim.level.length);
}

function showOverlay(won: boolean) {
  running = false;
  overlay.classList.remove('hidden');
  const snap = sim.snapshot();
  if (won) {
    overlayTitle.textContent = 'Cíl dosažen!';
    overlayMsg.textContent = `Zbývá ${snap.squad.unitCount} vojáků · ${snap.squad.weaponName}`;
    markWin(currentLevel, snap.squad.unitCount);
    const nextBtn = document.getElementById('btn-next') as HTMLButtonElement;
    nextBtn.style.display = currentLevel < LEVELS.length ? '' : 'none';
  } else {
    overlayTitle.textContent = 'Konec hry';
    overlayMsg.textContent = 'Dav padl. Zkus jiné brány nebo se vyhni hrozbám.';
    (document.getElementById('btn-next') as HTMLButtonElement).style.display = 'none';
  }
}

document.getElementById('btn-restart')!.addEventListener('click', () => startLevel(currentLevel));
document.getElementById('btn-next')!.addEventListener('click', () => {
  startLevel(Math.min(LEVELS.length, currentLevel + 1));
});
document.getElementById('btn-menu')!.addEventListener('click', () => {
  overlay.classList.add('hidden');
  hud.classList.add('hidden');
  hint.classList.add('hidden');
  menu.classList.remove('hidden');
  running = false;
  refreshMenu();
});

const sens = loadSensitivity();
sensSlider.value = String(sens);
sensVal.textContent = sens.toFixed(2);
input.setSensitivity(sens);
sensSlider.addEventListener('input', () => {
  const v = Number(sensSlider.value);
  sensVal.textContent = v.toFixed(2);
  input.setSensitivity(v);
  saveSensitivity(v);
});

refreshMenu();

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const trackSpan = LANE_WIDTH - sim.squad.radius * 2;
  const dx = input.consumeWorldDelta(dt, window.innerWidth, Math.max(1, trackSpan));

  if (running) {
    sim.tick(dt, dx);
    const snap = sim.snapshot();
    if (snap.phase === 'won') showOverlay(true);
    if (snap.phase === 'lost') showOverlay(false);

    hudLevel.textContent = `L${snap.level.levelId}`;
    hudWeapon.textContent = snap.squad.weaponName;
    hudDps.textContent = `DPS ${Math.round(snap.dps)}`;
    hudProgress.style.width = `${Math.round(snap.progress * 100)}%`;

    if (hintTimer > 0) {
      hintTimer -= dt;
      if (hintTimer <= 0) hint.classList.add('hidden');
    }

    renderer.render(snap, dt);
  } else if (!menu.classList.contains('hidden')) {
    // idle preview: keep camera on empty boot level
    if (!sim.level) sim.loadLevel(1);
    renderer.render(sim.snapshot(), dt);
  } else {
    renderer.render(sim.snapshot(), dt);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
