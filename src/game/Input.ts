import {
  STEERING_SENSITIVITY_DEFAULT,
  STEERING_SENSITIVITY_MAX,
  STEERING_SENSITIVITY_MIN,
  SWIPE_FOR_FULL_TRACK,
} from './config';

/**
 * Relative-drag steering.
 * At sensitivity 1.0, ~65% of screen width maps to full track span.
 */
export class Input {
  steeringSensitivity = STEERING_SENSITIVITY_DEFAULT;
  private pendingDx = 0;
  private smoothDx = 0;
  private dragging = false;
  private lastX = 0;
  private keyAxis = 0;
  private el: HTMLElement | null = null;

  attach(el: HTMLElement) {
    this.el = el;
    el.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  detach() {
    const el = this.el;
    if (el) {
      el.removeEventListener('pointerdown', this.onDown);
    }
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.el = null;
  }

  setSensitivity(v: number) {
    this.steeringSensitivity = clamp(v, STEERING_SENSITIVITY_MIN, STEERING_SENSITIVITY_MAX);
  }

  /**
   * World-space Δx for this frame.
   * @param trackSpan usable track width (far-left to far-right)
   */
  consumeWorldDelta(dt: number, screenWidth: number, trackSpan: number): number {
    const w = Math.max(screenWidth, 1);
    const span = Math.max(trackSpan, 1);
    const sens = this.steeringSensitivity;

    let raw = 0;
    if (this.dragging) {
      const dx = this.pendingDx;
      this.pendingDx = 0;
      if (Math.abs(dx) >= 0.5) {
        // Negated: camera is behind squad looking +Z; playtest showed unnegated drag felt mirrored
        raw = (-dx / w) * (span / SWIPE_FOR_FULL_TRACK) * sens;
      }
    } else {
      this.pendingDx = 0;
    }

    if (this.keyAxis !== 0) {
      raw += this.keyAxis * span * (1.8 * sens) * dt;
    }

    this.smoothDx = this.smoothDx * 0.15 + raw * 0.85;
    if (Math.abs(this.smoothDx) < 0.0005) this.smoothDx = 0;
    return this.smoothDx;
  }

  reset() {
    this.pendingDx = 0;
    this.smoothDx = 0;
    this.dragging = false;
  }

  private onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement)?.closest?.('button,input,label,.ui-panel')) return;
    this.dragging = true;
    this.lastX = e.clientX;
    this.pendingDx = 0;
    try {
      this.el?.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  private onMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.pendingDx += e.clientX - this.lastX;
    this.lastX = e.clientX;
  };

  private onUp = () => {
    this.dragging = false;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keyAxis = -1;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keyAxis = 1;
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (
      e.key === 'ArrowLeft' ||
      e.key === 'a' ||
      e.key === 'A' ||
      e.key === 'ArrowRight' ||
      e.key === 'd' ||
      e.key === 'D'
    ) {
      this.keyAxis = 0;
    }
  };
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
