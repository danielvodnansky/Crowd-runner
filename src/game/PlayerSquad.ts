import {
  LANE_WIDTH,
  MIN_UNITS,
  formationRadius,
} from './config';
import { type WeaponId, getWeapon } from './Weapons';

export class PlayerSquad {
  x = 0;
  z = 0;
  unitCount = MIN_UNITS;
  weaponId: WeaponId = 'pistol';
  /** When true, forward motion slows/stops (final boss hard block). */
  blocked = false;
  /** Living mini boss in hold range — soft slow so tougher minis are fightable. */
  miniHeld = false;

  reset(startUnits: number, weapon: WeaponId, startZ = 0) {
    this.x = 0;
    this.z = startZ;
    this.unitCount = Math.max(MIN_UNITS, Math.floor(startUnits));
    this.weaponId = weapon;
    this.blocked = false;
    this.miniHeld = false;
  }

  get radius(): number {
    return formationRadius(this.unitCount);
  }

  get weapon() {
    return getWeapon(this.weaponId);
  }

  clampX(laneWidth = LANE_WIDTH) {
    const half = laneWidth / 2;
    const r = this.radius;
    const min = -half + r;
    const max = half - r;
    this.x = Math.max(min, Math.min(max, this.x));
  }

  applyGate(op: 'add' | 'multiply' | 'subtract' | 'divide', value: number) {
    let n = this.unitCount;
    switch (op) {
      case 'add':
        n += value;
        break;
      case 'multiply':
        n = Math.floor(n * Math.max(0.1, value));
        break;
      case 'subtract':
        n -= value;
        break;
      case 'divide':
        n = Math.floor(n / Math.max(1, value));
        break;
    }
    // No army ceiling — level design keeps growth natural; only floor at MIN_UNITS.
    this.unitCount = Math.max(MIN_UNITS, Math.floor(n));
  }

  killUnits(n: number) {
    this.unitCount = Math.max(0, this.unitCount - Math.max(0, Math.floor(n)));
  }

  alive(): boolean {
    return this.unitCount >= MIN_UNITS;
  }
}
