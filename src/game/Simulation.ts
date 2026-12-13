import { LANE_WIDTH, footprintKills, meleeExchange } from './config';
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
  vx: number;
  vz: number;
  damage: number;
  alive: boolean;
  color: number;
  scale: number;
}

export interface RuntimeGateSide {
  op: GateOp;
  value: number;
  shootGain: number;
  maxValue: number;
  shootable: boolean;
  /** Visual pulse 0..1 after a shoot tick */
  pulse: number;
}

export interface RuntimeGate {
  kind: 'gate';
  id: number;
  z: number;
  left: RuntimeGateSide;
  right: RuntimeGateSide;
  halfWidth: number;
  triggered: boolean;
  hitAccLeft: number;
  hitAccRight: number;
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

export interface RuntimeHorde {
  kind: 'horde';
  id: number;
  z: number;
  x: number;
  count: number;
  maxCount: number;
  hpPerZombie: number;
  moveSpeed: number;
  totalHp: number;
  alive: boolean;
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
  };
}

export class Simulation {
  phase: GamePhase = 'ready';
  level!: LevelDef;
  squad = new PlayerSquad();
  entities: RuntimeEntity[] = [];
  projectiles: Projectile[] = [];
  floats: FloatText[] = [];
  events: SimEvent[] = [];
  private fireAcc = 0;
  private prevZ = 0;
  private finishArmed = false;

  loadLevel(levelId: number) {
    this.level = getLevel(levelId);
    this.squad.reset(this.level.startingUnits, this.level.startingWeapon, 0);
    this.entities = this.level.entities.map((e) => this.spawn(e));
    this.projectiles = [];
    this.floats = [];
    this.events = [];
    this.fireAcc = 0;
    this.prevZ = 0;
    this.finishArmed = false;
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
          hitAccLeft: 0,
          hitAccRight: 0,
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
      case 'zombie_horde':
        return {
          kind: 'horde',
          id: uid(),
          z: e.z,
          x: e.x,
          count: e.count,
          maxCount: e.count,
          hpPerZombie: e.hpPerZombie,
          moveSpeed: e.moveSpeed,
          totalHp: e.count * e.hpPerZombie,
          alive: true,
        };
      case 'boss':
        return {
          kind: 'boss',
          id: uid(),
          z: e.z,
          x: 0,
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
        };
    }
  }

  tick(dt: number, steerDx: number) {
    this.events = [];
    if (this.phase !== 'playing') {
      this.updateFloats(dt);
      this.decayGatePulses(dt);
      return;
    }

    const speed = this.squad.blocked ? this.level.baseSpeed * 0.15 : this.level.baseSpeed;
    this.prevZ = this.squad.z;
    this.squad.z += speed * dt;
    this.squad.x += steerDx;
    this.squad.clampX(LANE_WIDTH);

    this.updateHordes(dt);
    this.updateBosses(dt);
    this.fire(dt);
    this.updateProjectiles(dt);
    this.resolveGates();
    this.resolveHazards();
    this.resolveHordeContact();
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
      e.left.pulse = Math.max(0, e.left.pulse - dt * 4);
      e.right.pulse = Math.max(0, e.right.pulse - dt * 4);
    }
  }

  private updateHordes(dt: number) {
    for (const e of this.entities) {
      if (e.kind !== 'horde' || !e.alive) continue;
      if (e.moveSpeed > 0 && e.z > this.squad.z + 1) {
        e.z -= e.moveSpeed * dt;
      }
    }
  }

  private updateBosses(dt: number) {
    for (const e of this.entities) {
      if (e.kind !== 'boss' || !e.alive) continue;
      e.attackCd -= dt;
      e.contactCd = Math.max(0, e.contactCd - dt);
      const dist = e.z - this.squad.z;
      if (e.attack && dist < 28 && dist > 4 && e.attackCd <= 0) {
        e.slamX = this.squad.x;
        e.attackCd = e.attack === 'slam' ? 2.8 : 3.2;
      }
      if (e.slamX !== null && dist < 10 && dist > 0) {
        if (Math.abs(this.squad.x - e.slamX) < 1.8 + this.squad.radius * 0.3) {
          const kills = footprintKills(this.squad.unitCount, this.squad.radius, 1.6, false);
          this.squad.killUnits(kills);
          this.pushFloat(this.squad.x, 2.2, this.squad.z, `-${kills}`, '#ff6688');
          this.events.push({ type: 'unit_loss', payload: { n: kills, reason: 'boss_attack' } });
        }
        e.slamX = null;
      }
    }
    this.squad.blocked = this.entities.some(
      (e) =>
        e.kind === 'boss' &&
        e.alive &&
        !e.mini &&
        e.z - this.squad.z < 6 &&
        e.z - this.squad.z > -1,
    );
  }

  private fire(dt: number) {
    const w = this.squad.weapon;
    const rate = w.fireRate * (1 + Math.min(8, Math.sqrt(this.squad.unitCount) * 0.35));
    this.fireAcc += dt * rate;
    const dps = armyDps(this.squad.unitCount, this.squad.weaponId);
    this.applyMathDamage(dt, dps);
    this.applyGateShots(dt, rate);

    while (this.fireAcc >= 1) {
      this.fireAcc -= 1;
      const pellets = w.id === 'shotgun' ? 5 : 1;
      for (let i = 0; i < pellets; i++) {
        const spread = (Math.random() - 0.5) * w.spread * 2;
        this.projectiles.push({
          id: uid(),
          x: this.squad.x + spread * 0.4,
          z: this.squad.z + 1.2,
          vx: spread * 8,
          vz: w.projectileSpeed,
          damage: w.damage,
          alive: true,
          color: w.tracerColor,
          scale: w.tracerScale,
        });
      }
    }
    if (this.projectiles.length > 120) {
      this.projectiles = this.projectiles.filter((p) => p.alive).slice(-80);
    }
  }

  /**
   * Classic ad mechanic: while a shootable gate is ahead, hits raise its value.
   * Aim side by squad.x (left half / right half).
   */
  private applyGateShots(dt: number, fireRate: number) {
    const range = 32;
    for (const e of this.entities) {
      if (e.kind !== 'gate' || e.triggered) continue;
      const dz = e.z - this.squad.z;
      if (dz < 1 || dz > range) continue;

      const aimingLeft = this.squad.x < 0;
      const side = aimingLeft ? e.left : e.right;
      if (!side.shootable) continue;

      // Slow readable growth: ~1 gain tick per ~0.35–0.7s at pistol, mild crowd scale
      const hitRate = fireRate * (0.22 + Math.min(0.35, Math.sqrt(this.squad.unitCount) * 0.035));
      if (aimingLeft) e.hitAccLeft += hitRate * dt;
      else e.hitAccRight += hitRate * dt;

      const acc = aimingLeft ? e.hitAccLeft : e.hitAccRight;
      const whole = Math.floor(acc);
      if (whole <= 0) continue;
      if (aimingLeft) e.hitAccLeft -= whole;
      else e.hitAccRight -= whole;

      for (let i = 0; i < whole; i++) {
        if (!this.bumpGateSide(side)) break;
      }
      if (whole > 0) {
        side.pulse = 1;
        this.events.push({
          type: 'gate_shot',
          payload: { gateId: e.id, side: aimingLeft ? 'left' : 'right', value: side.value },
        });
      }
    }
  }

  private bumpGateSide(side: RuntimeGateSide): boolean {
    if (!side.shootable) return false;
    if (side.op === 'subtract') {
      side.value = Math.max(0, side.value - side.shootGain);
      if (side.value <= 0) {
        side.op = 'add';
        side.value = 0;
      }
      return true;
    }
    if (side.op === 'divide') return false;
    if (side.value >= side.maxValue) return false;
    side.value = Math.min(side.maxValue, side.value + side.shootGain);
    // multiply: keep one decimal
    if (side.op === 'multiply') {
      side.value = Math.round(side.value * 10) / 10;
    } else {
      side.value = Math.round(side.value);
    }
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
      .filter((e) => e.z >= this.squad.z - 0.5 && e.z <= this.squad.z + 38)
      .sort((a, b) => a.z - b.z);

    for (const t of targets) {
      if (remaining <= 0) break;
      if (t.kind === 'weapon') {
        const deal = Math.min(t.hp, remaining);
        t.hp -= deal;
        remaining -= deal;
        if (t.hp <= 0) this.breakWeapon(t);
      } else if (t.kind === 'horde') {
        const deal = Math.min(t.totalHp, remaining);
        t.totalHp -= deal;
        remaining -= deal;
        const newCount = Math.max(0, Math.ceil(t.totalHp / t.hpPerZombie));
        if (newCount < t.count) {
          const died = t.count - newCount;
          t.count = newCount;
          this.events.push({ type: 'horde_kill', payload: { id: t.id, died } });
        }
        if (t.totalHp <= 0 || t.count <= 0) {
          t.alive = false;
          t.count = 0;
          this.pushFloat(t.x, 2, t.z, 'CLEAR', '#aaffaa');
        }
      } else if (t.kind === 'boss') {
        const deal = Math.min(t.hp, remaining);
        t.hp -= deal;
        remaining -= deal;
        this.events.push({ type: 'boss_hit', payload: { dmg: deal } });
        if (t.hp <= 0) this.killBoss(t);
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.z > this.squad.z + 45 || Math.abs(p.x) > LANE_WIDTH) {
        p.alive = false;
        continue;
      }
      for (const e of this.entities) {
        if (!p.alive) break;
        if (e.kind === 'gate' && !e.triggered) {
          if (Math.abs(p.z - e.z) < 1.0) {
            const leftHit = p.x < 0;
            const side = leftHit ? e.left : e.right;
            if (side.shootable) {
              this.bumpGateSide(side);
              side.pulse = 1;
              p.alive = false;
              this.events.push({
                type: 'gate_shot',
                payload: { gateId: e.id, side: leftHit ? 'left' : 'right' },
              });
            }
          }
        } else if (e.kind === 'weapon' && e.alive) {
          if (Math.abs(p.z - e.z) < 1.2 && Math.abs(p.x - e.x) < 1.4) {
            e.hp -= p.damage * 0.15;
            p.alive = false;
            if (e.hp <= 0) this.breakWeapon(e);
          }
        } else if (e.kind === 'horde' && e.alive) {
          if (Math.abs(p.z - e.z) < 1.4 && Math.abs(p.x - e.x) < 1.8 + Math.sqrt(e.count) * 0.08) {
            p.alive = false;
          }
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
    if (!b.mini) this.finishArmed = true;
  }

  private resolveGates() {
    const z0 = this.prevZ;
    const z1 = this.squad.z;
    for (const e of this.entities) {
      if (e.kind !== 'gate' || e.triggered) continue;
      if (z0 < e.z && z1 >= e.z) {
        e.triggered = true;
        const side = this.squad.x < 0 ? e.left : e.right;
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
          payload: {
            label: formatGate(side),
            side: this.squad.x < 0 ? 'left' : 'right',
            delta,
          },
        });
      }
    }
  }

  private resolveHazards() {
    for (const e of this.entities) {
      if (e.kind !== 'hazard' || e.hit) continue;
      const dz = Math.abs(e.z - this.squad.z);
      const dx = Math.abs(e.x - this.squad.x);
      const hitZ = dz < e.depth * 0.55 + 0.6;
      const hitX = dx < e.width * 0.5 + this.squad.radius * 0.65;
      if (hitZ && hitX) {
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
        this.events.push({ type: 'unit_loss', payload: { n: kills, reason: e.subtype } });
      }
    }
  }

  private resolveHordeContact() {
    for (const e of this.entities) {
      if (e.kind !== 'horde' || !e.alive) continue;
      const dz = e.z - this.squad.z;
      if (dz < 1.2 && dz > -0.8 && Math.abs(e.x - this.squad.x) < 2.2 + this.squad.radius) {
        const result = meleeExchange(
          this.squad.unitCount,
          this.squad.weapon.meleeMul,
          e.count,
          e.hpPerZombie,
        );
        const lost = this.squad.unitCount - result.playerLeft;
        this.squad.unitCount = result.playerLeft;
        e.count = result.hordeLeft;
        e.totalHp = e.count * e.hpPerZombie;
        if (e.count <= 0) {
          e.alive = false;
          this.pushFloat(e.x, 2, e.z, 'MELEE WIN', '#aaffcc');
        } else {
          this.pushFloat(this.squad.x, 2.2, this.squad.z, `-${lost}`, '#ff6688');
        }
        this.events.push({
          type: 'horde_melee',
          payload: { lost, hordeLeft: e.count },
        });
      }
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
        const cap = Math.max(2, Math.floor(this.squad.unitCount * 0.18));
        const n = Math.min(kills, cap);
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
    if (this.finishArmed) {
      const boss = finalBosses.find((b) => b.kind === 'boss') as RuntimeBoss | undefined;
      if (boss && this.squad.z >= boss.z + 1.5) {
        this.phase = 'won';
        this.events.push({ type: 'win' });
      }
    }
  }

  private pushFloat(x: number, y: number, z: number, text: string, color: string) {
    this.floats.push({ id: uid(), x, y, z, text, color, life: 0.9 });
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
      progress: Math.min(1, this.squad.z / this.level.length),
      entities: this.entities,
      projectiles: this.projectiles.filter((p) => p.alive),
      floats: this.floats,
      dps: armyDps(this.squad.unitCount, this.squad.weaponId),
      events: this.events,
    };
  }
}

function formatGate(side: { op: string; value: number }): string {
  const v =
    side.op === 'multiply' ? (Math.round(side.value * 10) / 10).toString() : String(Math.round(side.value));
  switch (side.op) {
    case 'add':
      return `+${v}`;
    case 'multiply':
      return `×${v}`;
    case 'subtract':
      return `−${v}`;
    case 'divide':
      return `÷${v}`;
    default:
      return v;
  }
}
