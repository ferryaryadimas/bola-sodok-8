import { TABLE, isValidCuePlacement } from "../shared/poolPhysics.js";
import type { Ball, Vec2 } from "../shared/types.js";
import type { PoolRenderer } from "./renderer25d.js";

export interface InputCallbacks {
  canInteract: () => boolean;
  getBalls: () => Ball[];
  isBallInHand: () => boolean;
  isKitchenOnly: () => boolean;
  onAimChange: (dir: Vec2, pull: number) => void;
  onCueMoved: (pos: Vec2, valid: boolean) => void;
  onPlaceCommitted?: () => void;
  onSpinChange: (spin: Vec2) => void;
  onShoot: (power: number) => void;
  onUnlockAudio: () => void;
}

export class InputController {
  private aimingPointerId: number | null = null;
  private draggingCue = false;
  private lastAngle = 0;
  private aimDir: Vec2 = { x: 1, y: 0 };
  private pullRatio = 0;
  private spin: Vec2 = { x: 0, y: 0 };

  private powerPointerId: number | null = null;
  private powerStartY = 0;
  private spinPointerId: number | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private renderer: PoolRenderer,
    private powerTrack: HTMLElement,
    private powerFill: HTMLElement,
    private powerKnob: HTMLElement,
    private powerLabel: HTMLElement,
    private spinPad: HTMLElement,
    private spinDot: HTMLElement,
    private spinBtnDot: HTMLElement,
    private cb: InputCallbacks
  ) {
    this.bindEvents();
  }

  getAimDir(): Vec2 { return this.aimDir; }
  getPull(): number { return this.pullRatio; }
  getSpin(): Vec2 { return this.spin; }

  setAimDir(dir: Vec2): void {
    const l = Math.hypot(dir.x, dir.y) || 1;
    this.aimDir = { x: dir.x / l, y: dir.y / l };
    this.lastAngle = Math.atan2(this.aimDir.y, this.aimDir.x);
  }

  resetSpin(): void {
    this.spin = { x: 0, y: 0 };
    this.updateSpinDots();
    this.cb.onSpinChange(this.spin);
  }

  private updatePowerUI(ratio: number): void {
    const pct = Math.max(0, Math.min(1, ratio)) * 100;
    this.powerFill.style.height = `${pct}%`;
    const maxTop = Math.max(10, this.powerTrack.clientHeight - 26);
    this.powerKnob.style.top = `${2 + (maxTop * pct) / 100}px`;
    this.powerLabel.textContent = ratio < 0.05 ? (ratio > 0 ? "BATAL" : "TARIK") : `${Math.round(pct)}%`;
  }

  private updateSpinDots(): void {
    const padR = 54;
    this.spinDot.style.left = `${66 + this.spin.x * padR}px`;
    this.spinDot.style.top = `${66 - this.spin.y * padR}px`;
    this.spinBtnDot.style.left = `${50 + this.spin.x * 32}%`;
    this.spinBtnDot.style.top = `${50 - this.spin.y * 32}%`;
  }

  private bindEvents(): void {
    this.canvas.addEventListener("pointerdown", (ev) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canInteract()) return;
      this.canvas.setPointerCapture(ev.pointerId);
      this.aimingPointerId = ev.pointerId;

      const rect = this.canvas.getBoundingClientRect();
      const wp = this.renderer.toWorld(ev.clientX - rect.left, ev.clientY - rect.top);
      const balls = this.cb.getBalls();
      const cue = balls.find((b) => b.id === 0);

      if (cue && this.cb.isBallInHand() && Math.hypot(wp.x - cue.pos.x, wp.y - cue.pos.y) < TABLE.R * 2.6) {
        this.draggingCue = true;
        return;
      }

      this.draggingCue = false;
      if (cue) {
        const dx = wp.x - cue.pos.x;
        const dy = wp.y - cue.pos.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01) this.lastAngle = Math.atan2(dy, dx);
      }
    });

    this.canvas.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== this.aimingPointerId || !this.cb.canInteract()) return;
      const rect = this.canvas.getBoundingClientRect();
      const wp = this.renderer.toWorld(ev.clientX - rect.left, ev.clientY - rect.top);
      const balls = this.cb.getBalls();
      const cue = balls.find((b) => b.id === 0);
      if (!cue) return;

      if (this.draggingCue) {
        const hw = TABLE.W / 2 - TABLE.R - 0.004;
        const hh = TABLE.H / 2 - TABLE.R - 0.004;
        const clamped = {
          x: Math.max(-hw, Math.min(hw, wp.x)),
          y: Math.max(-hh, Math.min(hh, wp.y)),
        };
        const valid = isValidCuePlacement(balls, clamped, this.cb.isKitchenOnly());
        if (valid) cue.pos = clamped;
        this.cb.onCueMoved(cue.pos, valid);
        return;
      }

      const dx = wp.x - cue.pos.x;
      const dy = wp.y - cue.pos.y;
      const distPx = Math.hypot(dx, dy) * this.renderer.getScale();
      if (distPx < 8) return;

      const targetAngle = Math.atan2(dy, dx);
      let delta = targetAngle - this.lastAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;

      const sensitivity = distPx > 120 ? 0.35 : 0.9;
      const curAngle = Math.atan2(this.aimDir.y, this.aimDir.x) + delta * sensitivity;
      this.aimDir = { x: Math.cos(curAngle), y: Math.sin(curAngle) };
      this.lastAngle = targetAngle;
      this.cb.onAimChange(this.aimDir, this.pullRatio);
    });

    const endAim = (ev: PointerEvent) => {
      if (ev.pointerId === this.aimingPointerId) {
        if (this.draggingCue) {
          const cue = this.cb.getBalls().find((b) => b.id === 0);
          if (cue) this.cb.onCueMoved(cue.pos, true);
          this.cb.onPlaceCommitted?.();
        }
        this.aimingPointerId = null;
        this.draggingCue = false;
      }
    };
    this.canvas.addEventListener("pointerup", endAim);
    this.canvas.addEventListener("pointercancel", endAim);

    this.powerTrack.addEventListener("pointerdown", (ev) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canInteract()) return;
      this.powerTrack.setPointerCapture(ev.pointerId);
      this.powerPointerId = ev.pointerId;
      this.powerStartY = ev.clientY;
      this.pullRatio = 0;
      this.updatePowerUI(0);
    });

    this.powerTrack.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== this.powerPointerId || !this.cb.canInteract()) return;
      const maxDrag = Math.max(120, this.powerTrack.clientHeight - 28);
      this.pullRatio = Math.max(0, Math.min(1, (ev.clientY - this.powerStartY) / maxDrag));
      this.updatePowerUI(this.pullRatio);
      this.cb.onAimChange(this.aimDir, this.pullRatio);
    });

    const endPower = (ev: PointerEvent) => {
      if (ev.pointerId !== this.powerPointerId) return;
      this.powerPointerId = null;
      const finalPull = this.pullRatio;
      this.pullRatio = 0;
      this.updatePowerUI(0);
      if (finalPull >= 0.05 && this.cb.canInteract()) {
        this.cb.onShoot(Math.pow(finalPull, 1.32));
      } else {
        this.cb.onAimChange(this.aimDir, 0);
      }
    };
    this.powerTrack.addEventListener("pointerup", endPower);
    this.powerTrack.addEventListener("pointercancel", endPower);

    const setSpinFromEvent = (ev: PointerEvent) => {
      const rect = this.spinPad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.42;
      let sx = (ev.clientX - cx) / maxR;
      let sy = -(ev.clientY - cy) / maxR;
      const mag = Math.hypot(sx, sy);
      if (mag > 1) { sx /= mag; sy /= mag; }
      this.spin = { x: sx, y: sy };
      this.updateSpinDots();
      this.cb.onSpinChange(this.spin);
    };

    this.spinPad.addEventListener("pointerdown", (ev) => {
      this.cb.onUnlockAudio();
      this.spinPad.setPointerCapture(ev.pointerId);
      this.spinPointerId = ev.pointerId;
      setSpinFromEvent(ev);
    });
    this.spinPad.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== this.spinPointerId) return;
      setSpinFromEvent(ev);
    });
    const endSpin = (ev: PointerEvent) => {
      if (ev.pointerId === this.spinPointerId) this.spinPointerId = null;
    };
    this.spinPad.addEventListener("pointerup", endSpin);
    this.spinPad.addEventListener("pointercancel", endSpin);

    window.addEventListener("keydown", (ev) => {
      if (!this.cb.canInteract()) return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      const step = ev.shiftKey ? 0.003 : 0.025;
      if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") {
        const a = Math.atan2(this.aimDir.y, this.aimDir.x) + step;
        this.aimDir = { x: Math.cos(a), y: Math.sin(a) };
        this.cb.onAimChange(this.aimDir, this.pullRatio);
      } else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") {
        const a = Math.atan2(this.aimDir.y, this.aimDir.x) - step;
        this.aimDir = { x: Math.cos(a), y: Math.sin(a) };
        this.cb.onAimChange(this.aimDir, this.pullRatio);
      } else if (ev.key === " ") {
        ev.preventDefault();
        this.pullRatio = Math.min(1, this.pullRatio + 0.04);
        this.updatePowerUI(this.pullRatio);
      } else if (ev.key === "Escape") {
        this.pullRatio = 0;
        this.updatePowerUI(0);
      }
    });

    window.addEventListener("keyup", (ev) => {
      if (ev.key === " " && this.pullRatio >= 0.05 && this.cb.canInteract()) {
        const p = Math.pow(this.pullRatio, 1.32);
        this.pullRatio = 0;
        this.updatePowerUI(0);
        this.cb.onShoot(p);
      }
    });
  }
}
