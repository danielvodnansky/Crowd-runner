import {
  BOSS_DAMAGE_FACTOR,
  BOSS_ENGAGE_RANGE,
  LANE_WIDTH,
  MOVE_SPEED_SCALE,
  footprintKills,
} from './config';
import { formationSlot, visibleCount } from './Formation';
import { resolveBulletGateHit } from './GateHits';
import { PlayerSquad } from './PlayerSquad';
import { armyDps, getWeapon, type WeaponId } from './Weapons';
import {
  gateShootDefaults,
  getLevel,
  type GateOp,
  type GateSide,
  type LevelDef,
  type LevelEntity,
} from './levels.config';

export type GamePhase = 'ready' | 'playing' | 'won' | 'lost';
export type ZombieType = 'normal' | 'runner' | 'tank';

export interface FloatText {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
}

export interface Projectile {
  id: number;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  vx: number;
  vz: number;
  damage: number;
  alive: boolean;
  color: number;
  scale: number;
  /** Formation slot that fired (for muzzle VFX) */
  shooter: number;
}

export interface RuntimeGateSide {
  op: GateOp;
  value: number;
  shootGain: number;
  maxValue: number;
  shootable: boolean;
  pulse: number;
  hitCount: number;
}

export interface RuntimeGate {
  kind: 'gate';
  id: number;
  z: number;
  left: RuntimeGateSide;
  right: RuntimeGateSide;
  halfWidth: number;
  triggered: boolean;
}

export interface RuntimeWeaponTarget {
  kind: 'weapon';
  id: number;
  z: number;
  x: number;
  hp: number;
  maxHp: number;
  weaponId: WeaponId;
  alive: boolean;
}

export interface RuntimeHazard {
  kind: 'hazard';
  id: number;
  z: number;
  x: number;
  width: number;
  depth: number;
  subtype: string;
  frontal: boolean;
  hit: boolean;
}

export interface RuntimeZombie {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  type: ZombieType;
  speed: number;
  radius: number;
  alive: boolean;
  phase: number;
}

export interface RuntimeHorde {
  kind: 'horde';
  id: number;
  z: number;
  x: number;
  /** Alive count (derived) */
  count: number;
  maxCount: number;
  hpPerZombie: number;
  moveSpeed: number;
  totalHp: number;
  alive: boolean;
  zombies: RuntimeZombie[];
}

export interface RuntimeBoss {
  kind: 'boss';
  id: number;
  z: number;
  x: number;
  name: string;
  hp: number;
  maxHp: number;
  size: number;
  rewardWeapon?: WeaponId;
  attack?: 'slam' | 'barrel';
  mini: boolean;
  alive: boolean;
  attackCd: number;
  slamX: number | null;
  contactCd: number;
  /** Stable anim seed 0..1 */
  phase: number;
  /** 0 idle → 1 winding up a slam */
  windup: number;
}

export type RuntimeEntity =
  | RuntimeGate
  | RuntimeWeaponTarget
  | RuntimeHazard
  | RuntimeHorde
  | RuntimeBoss;

export interface SimEvent {
  type:
    | 'gate'
    | 'gate_shot'
    | 'weapon_pickup'
    | 'hazard_hit'
    | 'horde_kill'
    | 'horde_melee'
    | 'boss_hit'
    | 'boss_dead'
    | 'crate_break'
    | 'unit_loss'
    | 'muzzle'
    | 'win'
    | 'lose';
  payload?: Record<string, unknown>;
}

export interface SimSnapshot {
  phase: GamePhase;
  level: LevelDef;
  squad: {
    x: number;
    z: number;
    unitCount: number;
    radius: number;
    weaponId: WeaponId;
    weaponName: string;
    blocked: boolean;
  };
  progress: number;
  entities: RuntimeEntity[];
  projectiles: Projectile[];
  floats: FloatText[];
  dps: number;
  events: SimEvent[];
  time: number;
}

let nextId = 1;
function uid() {
  return nextId++;
}

function toRuntimeSide(side: GateSide): RuntimeGateSide {
  const d = gateShootDefaults(side);
  return {
    op: side.op,
    value: side.value,
    shootGain: d.shootGain,
    maxValue: d.maxValue,
    shootable: d.shootable,
    pulse: 0,
    hitCount: 0,
  };
}

function zombieStats(type: ZombieType, baseHp: number, baseSpeed: number) {
  const base = Math.max(2.8, baseSpeed || 3.2);
  if (type === 'runner') {
    return { hp: Math.max(4, Math.floor(baseHp * 0.55)), speed: base * 1.75, radius: 0.22 };
  }
  if (type === 'tank') {
    return { hp: Math.floor(baseHp * 2.4), speed: base * 0.65, radius: 0.38 };
  }
  return { hp: baseHp, speed: base, radius: 0.28 };
}

export class Simulation {
  phase: GamePhase = 'ready';
  level!: LevelDef;
  squad = new PlayerSquad();
  entities: RuntimeEntity[] = [];
  projectiles: Projectile[] = [];
  floats: FloatText[] = [];
  events: SimEvent[] = [];
  time = 0;
  private fireAcc = 0;
  private fireSlot = 0;
  private prevZ = 0;

  loadLevel(levelId: number) {
    nextId = 1;
    this.level = getLevel(levelId);
    this.squad.reset(this.level.startingUnits, this.level.startingWeapon, -this.level.leadIn);
    this.entities = this.level.entities.map((e) => this.spawn(e));
    this.projectiles = [];
    this.floats = [];
    this.events = [];
    this.fireAcc = 0;
    this.fireSlot = 0;
    this.prevZ = -this.level.leadIn;
    this.time = 0;
    this.phase = 'ready';
  }

  start() {
    this.phase = 'playing';
  }

  private spawn(e: LevelEntity): RuntimeEntity {
    switch (e.type) {
      case 'gate_pair':
        return {
          kind: 'gate',
          id: uid(),
          z: e.z,
          left: toRuntimeSide(e.left),
          right: toRuntimeSide(e.right),
          halfWidth: e.halfWidth ?? LANE_WIDTH / 2,
          triggered: false,
        };
      case 'weapon_target':
        return {
          kind: 'weapon',
          id: uid(),
          z: e.z,
          x: e.x,
          hp: e.hp,
          maxHp: e.hp,
          weaponId: e.weaponId,
          alive: true,
        };
      case 'static_hazard':
        return {
          kind: 'hazard',
          id: uid(),
          z: e.z,
          x: e.x,
          width: e.width,
          depth: e.depth ?? 1.2,
          subtype: e.subtype,
          frontal: !!e.frontal || e.subtype === 'wall',
          hit: false,
        };
      case 'zombie_horde': {
        const mix = e.mix ?? 'mixed';
        const zombies: RuntimeZombie[] = [];
        const n = Math.min(e.count, 180);
        for (let i = 0; i < n; i++) {
          let type: ZombieType = 'normal';
          if (mix === 'runners') type = 'runner';
          else if (mix === 'tanks') type = 'tank';
          else if (mix === 'mixed') {
            const r = i % 7;
            type = r === 0 ? 'tank' : r <= 2 ? 'runner' : 'normal';
          }
          const st = zombieStats(type, e.hpPerZombie, e.moveSpeed);
          const packR = 3.1 + Math.min(4.6, Math.sqrt(n) * 0.11);
          const slot = formationSlot(i, n, e.x, e.z, packR);
          const depth = ((i * 13) % 15) * 0.42;
          zombies.push({
            id: uid(),
            x: slot.x,
            z: slot.z + depth,
            hp: st.hp,
            maxHp: st.hp,
            type,
            speed: st.speed,
            radius: st.radius,
            alive: true,
            phase: slot.phase,
          });
        }
        const totalHp = zombies.reduce((s, z) => s + z.hp, 0);
        return {
          kind: 'horde',
          id: uid(),
          z: e.z,
          x: e.x,
          count: n,
          maxCount: n,
          hpPerZombie: e.hpPerZombie,
          moveSpeed: e.moveSpeed,
          totalHp,
          alive: true,
          zombies,
        };
      }
      case 'boss': {
        const id = uid();
        return {
          kind: 'boss',
          id,
          z: e.z,
          x: ((id * 17) % 7) - 3,
          name: e.name,
          hp: e.hp,
          maxHp: e.hp,
          size: e.size,
          rewardWeapon: e.rewardWeapon,
          attack: e.attack,
          mini: !!e.mini,
          alive: true,
          attackCd: 2.2,
          slamX: null,
          contactCd: 0,
          phase: (id % 97) / 97,
          windup: 0,
        };
      }
    }
  }

  tick(dt: number, steerDx: number) {
    this.events = [];
    if (this.phase !== 'playing') {
      this.time += dt;
      this.updateFloats(dt);
      this.decayGatePulses(dt);
      return;
    }

    this.updateBossHoldFlags();
    const speedMul = this.squad.blocked ? 0.15 : this.squad.miniHeld ? 0.28 : 1;
    const speed = this.level.baseSpeed * speedMul * MOVE_SPEED_SCALE;
    this.prevZ = this.squad.z;
    this.squad.z += speed * dt;
    this.squad.x += steerDx;
    this.squad.clampX(LANE_WIDTH);

    // Opening runway is travel only. Snap onto the original start so the
    // first gate, first enemy, and combat clocks begin exactly as before.
    const onRunway = this.prevZ < 0;
    if (onRunway && this.squad.z >= 0) this.squad.z = 0;
    if (!onRunway) {
      this.time += dt;
      this.updateHordes(dt);
      this.updateBosses(dt);
      this.fire(dt);
    }
    this.updateProjectiles(dt);
    this.resolveGates();
    this.resolveHazards();
    this.resolveZombieContact();
    this.resolveBossContact();
    this.checkFinish();
    this.updateFloats(dt);
    this.decayGatePulses(dt);

    if (!this.squad.alive()) {
      this.phase = 'lost';
      this.events.push({ type: 'lose' });
    }
  }

  private decayGatePulses(dt: number) {
    for (const e of this.entities) {
      if (e.kind !== 'gate') continue;
      e.left.pulse = Math.max(0, e.left.pulse - dt * 5);
      e.right.pulse = Math.max(0, e.right.pulse - dt * 5);
    }
  }

  private updateHordes(dt: number) {
    for (const e of this.entities) {
      if (e.kind !== 'horde' || !e.alive) continue;
      let alive = 0;
      let hp = 0;
      let sumZ = 0;
      for (const z of e.zombies) {
        if (!z.alive) continue;
        // Hold track Z — soldiers close the gap. Only slow sidestep toward army X.
        const dist = z.z - this.squad.z;
        if (dist > -1.2 && dist < 48) {
          const sidestep = (0.55 + (z.type === 'runner' ? 0.25 : 0)) * MOVE_SPEED_SCALE;
          const dx = this.squad.x - z.x;
          const step = Math.min(Math.abs(dx), sidestep * dt);
          z.x += Math.sign(dx) * step;
          z.x += Math.sin(this.time * 2.2 + z.phase * 10) * 0.08 * MOVE_SPEED_SCALE * dt;
          z.x = Math.max(-LANE_WIDTH / 2 + 0.3, Math.min(LANE_WIDTH / 2 - 0.3, z.x));
        }
        alive++;
        hp += z.hp;
        sumZ += z.z;
      }
      e.count = alive;
      e.totalHp = hp;
      e.alive = alive > 0;
      if (alive > 0) e.z = sumZ / alive;
    }
  }

  private updateBosses(dt: number) {
    for (const e of this.entities) {
      if (e.kind !== 'boss' || !e.alive) continue;
      e.attackCd -= dt;
      e.contactCd = Math.max(0, e.contactCd - dt);
      const dist = e.z - this.squad.z;

      // Stalk / threaten: pace and drift toward the squad when in view
      if (dist < 55 && dist > -2) {
        const pace =
          Math.sin(this.time * (e.mini ? 2.4 : 1.7) + e.phase * 9) *
          (e.mini ? 2.1 : 2.8) *
          MOVE_SPEED_SCALE;
        const chase =
          (this.squad.x - e.x) *
          Math.min(1.6, 1.1 * dt * (dist < 22 ? 2.4 : 1.2)) *
          MOVE_SPEED_SCALE;
        e.x += chase + pace * dt;
        const lim = LANE_WIDTH / 2 - 0.9;
        e.x = Math.max(-lim, Math.min(lim, e.x));
      }

      if (e.attack && dist < 28 && dist > 4 && e.attackCd <= 0) {
        e.slamX = this.squad.x;
        e.windup = 1;
        e.attackCd = e.attack === 'slam' ? 2.8 : 3.2;
      }
      if (e.windup > 0) e.windup = Math.max(0, e.windup - dt * 1.35);
      if (e.slamX !== null && dist < 10 && dist > 0) {
        if (Math.abs(this.squad.x - e.slamX) < 1.8 + this.squad.radius * 0.3) {
          const kills = footprintKills(this.squad.unitCount, this.squad.radius, 1.6, false);
          this.squad.killUnits(kills);
          this.pushFloat(this.squad.x, 2.2, this.squad.z, `-${kills}`, '#ff6688');
          this.events.push({ type: 'unit_loss', payload: { n: kills, reason: 'boss_attack' } });
        }
        e.slamX = null;
        e.windup = 0;
      }
    }
    this.updateBossHoldFlags();
  }

  /** Final bosses hard-block while alive; living minis soft-hold. Cannot walk past a live final. */
  private updateBossHoldFlags() {
    this.squad.blocked = this.entities.some(
      (e) => e.kind === 'boss' && e.alive && !e.mini && this.squad.z >= e.z - 6,
    );
    this.squad.miniHeld = this.entities.some(
      (e) =>
        e.kind === 'boss' &&
        e.alive &&
        !!e.mini &&
        e.z - this.squad.z < 8 &&
        e.z - this.squad.z > -1.2,
    );
    for (const e of this.entities) {
      if (e.kind === 'boss' && e.alive && !e.mini && this.squad.z > e.z - 0.35) {
        this.squad.z = e.z - 0.35;
      }
    }
  }

  /**
   * Each soldier fires from their own crowd slot (independent muzzle).
   * Shot rate ≈ weapon.fireRate × unitCount (capped for perf).
   * Gate increments come ONLY from these bullets.
   */
  private fire(dt: number) {
    const w = this.squad.weapon;
    const units = this.squad.unitCount;
    const vis = visibleCount(units);
    // Total shots/sec from whole squad; shotgun multiplies pellets visually less often
    const shotsPerSec = w.fireRate * Math.min(units, 48);
    this.fireAcc += dt * shotsPerSec;

    // Math DPS still melts crates/hordes/bosses (gates excluded)
    this.applyMathDamage(dt, armyDps(units, this.squad.weaponId));

    const pellets = w.id === 'shotgun' ? 3 : 1;
    while (this.fireAcc >= 1) {
      this.fireAcc -= 1;
      // Pick next shooter by round-robin so each unit fires separately
      const slot = this.fireSlot % vis;
      this.fireSlot++;
      const pos = formationSlot(
        slot,
        vis,
        this.squad.x,
        this.squad.z,
        this.squad.radius,
        this.time,
      );
      for (let p = 0; p < pellets; p++) {
        const spread = (Math.random() - 0.5) * w.spread * 2.4;
        const x = pos.x + spread * 0.2;
        const z = pos.z + 0.45 + (Math.random() - 0.5) * 0.25;
        this.projectiles.push({
          id: uid(),
          x,
          z,
          prevX: x,
          prevZ: z,
          vx: spread * 7,
          vz: w.projectileSpeed * (0.92 + Math.random() * 0.16),
          damage: w.damage,
          alive: true,
          color: w.tracerColor,
          scale: w.tracerScale * (w.id === 'shotgun' ? 0.7 : 1),
          shooter: slot,
        });
      }
      this.events.push({
        type: 'muzzle',
        payload: { x: pos.x, z: pos.z + 0.5, slot },
      });
    }

    if (this.projectiles.length > 220) {
      this.projectiles = this.projectiles.filter((p) => p.alive).slice(-160);
    }
  }

  bumpGateSide(side: RuntimeGateSide): boolean {
    if (!side.shootable) return false;
    side.hitCount++;
    if (side.op === 'subtract') {
      side.value = Math.max(0, side.value - side.shootGain);
      if (side.value <= 0) {
        side.op = 'add';
        side.value = 0;
        side.maxValue = Number.POSITIVE_INFINITY;
      }
      side.pulse = 1;
      return true;
    }
    if (side.op === 'divide') {
      // Player-favor: shrink divisor; at 1 convert to a small add
      side.value = Math.max(1, side.value - side.shootGain);
      side.value = Math.round(side.value * 100) / 100;
      if (side.value <= 1.05) {
        side.op = 'add';
        side.value = 2;
        side.maxValue = Number.POSITIVE_INFINITY;
        side.shootable = true;
      }
      side.pulse = 1;
      return true;
    }
    // Gate values are uncapped — shooting can grow add/mul without a ceiling.
    // Levels are authored so extreme armies do not arise under normal approach time.
    if (Number.isFinite(side.maxValue) && side.value >= side.maxValue) {
      side.pulse = 0.4;
      return false;
    }
    const next = side.value + side.shootGain;
    side.value = Number.isFinite(side.maxValue) ? Math.min(side.maxValue, next) : next;
    // Hundredths so slowed per-hit gains (0.035 / 0.0022) actually accumulate.
    side.value = Math.round(side.value * 100) / 100;
    side.pulse = 1;
    return true;
  }

  private applyMathDamage(dt: number, dps: number) {
    let remaining = dps * dt;
    const targets = this.entities
      .filter(
        (e) =>
          (e.kind === 'weapon' && e.alive) ||
          (e.kind === 'horde' && e.alive) ||
          (e.kind === 'boss' && e.alive),
      )
      .filter((e) => {
        // Hordes & bosses only melt in close engagement — not from half a lane away.
        const maxR =
          e.kind === 'horde' ? 12 : e.kind === 'boss' ? BOSS_ENGAGE_RANGE : 22;
        return e.z >= this.squad.z - 0.5 && e.z <= this.squad.z + maxR;
      })
      .sort((a, b) => a.z - b.z);

    for (const t of targets) {
      if (remaining <= 0) break;
      if (t.kind === 'weapon') {
        const deal = Math.min(t.hp, remaining);
        t.hp -= deal;
        remaining -= deal;
        if (t.hp <= 0) this.breakWeapon(t);
      } else if (t.kind === 'horde') {
        remaining = this.damageHorde(t, remaining);
      } else if (t.kind === 'boss') {
        // Bosses soak — full army DPS would delete them in one volley.
        const soak = remaining * BOSS_DAMAGE_FACTOR;
        const deal = Math.min(t.hp, soak);
        t.hp -= deal;
        remaining -= deal / Math.max(0.05, BOSS_DAMAGE_FACTOR);
        this.events.push({ type: 'boss_hit', payload: { dmg: deal } });
        if (t.hp <= 0) this.killBoss(t);
      }
    }
  }

  private damageHorde(h: RuntimeHorde, damage: number): number {
    let left = damage;
    const alive = h.zombies.filter((z) => z.alive).sort((a, b) => a.z - b.z);
    for (const z of alive) {
      if (left <= 0) break;
      const deal = Math.min(z.hp, left);
      z.hp -= deal;
      left -= deal;
      if (z.hp <= 0) {
        z.alive = false;
        this.events.push({ type: 'horde_kill', payload: { id: h.id, x: z.x, z: z.z } });
      }
    }
    h.count = h.zombies.filter((z) => z.alive).length;
    h.totalHp = h.zombies.reduce((s, z) => s + (z.alive ? z.hp : 0), 0);
    if (h.count <= 0) {
      h.alive = false;
      this.pushFloat(h.x, 2, h.z, 'CLEAR', '#aaffaa');
    }
    return left;
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.prevX = p.x;
      p.prevZ = p.z;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.z > this.squad.z + 50 || Math.abs(p.x) > LANE_WIDTH + 1) {
        p.alive = false;
        continue;
      }

      // Gate hits: swept plane test → exact panel by x
      for (const e of this.entities) {
        if (!p.alive) break;
        if (e.kind === 'gate' && !e.triggered) {
          const hit = resolveBulletGateHit(
            { prevX: p.prevX, prevZ: p.prevZ, x: p.x, z: p.z },
            e.z,
            LANE_WIDTH,
          );
          if (hit) {
            const side = hit.side === 'left' ? e.left : e.right;
            if (side.shootable) {
              this.bumpGateSide(side);
              this.events.push({
                type: 'gate_shot',
                payload: { gateId: e.id, side: hit.side, value: side.value, x: hit.x },
              });
            }
            p.alive = false;
            break;
          }
        } else if (e.kind === 'weapon' && e.alive) {
          if (Math.abs(p.z - e.z) < 1.1 && Math.abs(p.x - e.x) < 1.3) {
            e.hp -= p.damage * 0.2;
            p.alive = false;
            if (e.hp <= 0) this.breakWeapon(e);
          }
        } else if (e.kind === 'horde' && e.alive) {
          for (const z of e.zombies) {
            if (!z.alive) continue;
            if (Math.abs(p.z - z.z) < 0.9 && Math.abs(p.x - z.x) < z.radius + 0.25) {
              z.hp -= p.damage;
              p.alive = false;
              if (z.hp <= 0) {
                z.alive = false;
                this.events.push({ type: 'horde_kill', payload: { id: e.id, x: z.x, z: z.z } });
              }
              break;
            }
          }
          e.count = e.zombies.filter((z) => z.alive).length;
          e.totalHp = e.zombies.reduce((s, z) => s + (z.alive ? z.hp : 0), 0);
          if (e.count <= 0) e.alive = false;
        } else if (e.kind === 'boss' && e.alive) {
          if (Math.abs(p.z - e.z) < e.size && Math.abs(p.x - e.x) < e.size) {
            p.alive = false;
          }
        }
      }
    }
  }

  private breakWeapon(t: RuntimeWeaponTarget) {
    if (!t.alive) return;
    t.alive = false;
    t.hp = 0;
    this.squad.weaponId = t.weaponId;
    this.pushFloat(t.x, 2.4, t.z, getWeapon(t.weaponId).name, '#ffd24a');
    this.events.push({ type: 'weapon_pickup', payload: { weaponId: t.weaponId } });
    this.events.push({ type: 'crate_break', payload: { x: t.x, z: t.z } });
  }

  private killBoss(b: RuntimeBoss) {
    if (!b.alive) return;
    b.alive = false;
    b.hp = 0;
    if (b.rewardWeapon) this.squad.weaponId = b.rewardWeapon;
    this.squad.blocked = false;
    this.pushFloat(b.x, 3, b.z, b.mini ? 'MINI DOWN' : 'BOSS DOWN', '#ffee88');
    this.events.push({ type: 'boss_dead', payload: { name: b.name, mini: b.mini } });
  }

  private resolveGates() {
    const z0 = this.prevZ;
    const z1 = this.squad.z;
    for (const e of this.entities) {
      if (e.kind !== 'gate' || e.triggered) continue;
      if (z0 < e.z && z1 >= e.z) {
        e.triggered = true;
        // Camera looks +Z: screen-left = world +X → logical "left" gate
        const side = this.squad.x >= 0 ? e.left : e.right;
        const before = this.squad.unitCount;
        this.squad.applyGate(side.op, side.value);
        const delta = this.squad.unitCount - before;
        this.pushFloat(
          this.squad.x,
          2.5,
          e.z,
          delta >= 0 ? `+${delta}` : `${delta}`,
          delta >= 0 ? '#66ff99' : '#ff6688',
        );
        this.events.push({
          type: 'gate',
          payload: { side: this.squad.x >= 0 ? 'left' : 'right', delta },
        });
      }
    }
  }

  private resolveHazards() {
    for (const e of this.entities) {
      if (e.kind !== 'hazard' || e.hit) continue;
      const dz = Math.abs(e.z - this.squad.z);
      const dx = Math.abs(e.x - this.squad.x);
      if (dz < e.depth * 0.55 + 0.6 && dx < e.width * 0.5 + this.squad.radius * 0.65) {
        e.hit = true;
        const kills = footprintKills(
          this.squad.unitCount,
          this.squad.radius,
          e.width * 0.5,
          e.frontal,
        );
        this.squad.killUnits(kills);
        this.pushFloat(this.squad.x, 2.2, this.squad.z, `-${kills}`, '#ff4466');
        this.events.push({ type: 'hazard_hit', payload: { subtype: e.subtype, kills } });
      }
    }
  }

  /** Each zombie that reaches the formation kills one soldier. */
  private resolveZombieContact() {
    for (const e of this.entities) {
      if (e.kind !== 'horde' || !e.alive) continue;
      let killed = 0;
      for (const z of e.zombies) {
        if (!z.alive) continue;
        const dz = z.z - this.squad.z;
        const dx = Math.abs(z.x - this.squad.x);
        if (dz < 0.85 && dz > -0.6 && dx < this.squad.radius + z.radius + 0.35) {
          z.alive = false;
          killed++;
          this.squad.killUnits(1);
        }
      }
      if (killed > 0) {
        this.pushFloat(this.squad.x, 2.2, this.squad.z, `-${killed}`, '#ff6688');
        this.events.push({ type: 'horde_melee', payload: { lost: killed } });
        this.events.push({ type: 'unit_loss', payload: { n: killed, reason: 'zombie' } });
      }
      e.count = e.zombies.filter((z) => z.alive).length;
      e.totalHp = e.zombies.reduce((s, z) => s + (z.alive ? z.hp : 0), 0);
      e.alive = e.count > 0;
    }
  }

  private resolveBossContact() {
    for (const e of this.entities) {
      if (e.kind !== 'boss' || !e.alive || e.contactCd > 0) continue;
      const dz = e.z - this.squad.z;
      if (
        dz < e.size * 0.7 &&
        dz > -0.5 &&
        Math.abs(e.x - this.squad.x) < e.size * 0.7 + this.squad.radius
      ) {
        const kills = footprintKills(
          this.squad.unitCount,
          this.squad.radius,
          e.size * 0.5,
          false,
        );
        const n = Math.min(kills, Math.max(2, Math.floor(this.squad.unitCount * 0.18)));
        this.squad.killUnits(n);
        e.contactCd = 0.75;
        this.pushFloat(this.squad.x, 2.4, this.squad.z, `-${n}`, '#ff5577');
        this.events.push({ type: 'unit_loss', payload: { n, reason: 'boss_contact' } });
      }
    }
  }

  private checkFinish() {
    const finalBosses = this.entities.filter((e) => e.kind === 'boss' && !e.mini);
    const finalsDead =
      finalBosses.length === 0 || finalBosses.every((b) => b.kind === 'boss' && !b.alive);
    if (finalsDead && this.squad.z >= this.level.length - 2) {
      this.phase = 'won';
      this.events.push({ type: 'win' });
      return;
    }
    // Past the finish with a living boss is a loss — never soft-lock in the void.
    if (!finalsDead && this.squad.z >= this.level.length + 2) {
      this.phase = 'lost';
      this.events.push({ type: 'lose' });
    }
  }

  private pushFloat(x: number, y: number, z: number, text: string, color: string) {
    this.floats.push({ id: uid(), x, y, z, text, color, life: 0.85 });
  }

  private updateFloats(dt: number) {
    for (const f of this.floats) {
      f.life -= dt;
      f.y += dt * 1.4;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  snapshot(): SimSnapshot {
    return {
      phase: this.phase,
      level: this.level,
      squad: {
        x: this.squad.x,
        z: this.squad.z,
        unitCount: this.squad.unitCount,
        radius: this.squad.radius,
        weaponId: this.squad.weaponId,
        weaponName: this.squad.weapon.name,
        blocked: this.squad.blocked,
      },
      progress: Math.min(1, Math.max(0, this.squad.z + this.level.leadIn) / (this.level.length + this.level.leadIn)),
      entities: this.squad.z < 0 ? [] : this.entities,
      projectiles: this.projectiles.filter((p) => p.alive),
      floats: this.floats,
      dps: armyDps(this.squad.unitCount, this.squad.weaponId),
      events: this.events,
      time: this.time,
    };
  }
}
