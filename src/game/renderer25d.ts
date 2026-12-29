import { HEAD_STRING_X, TABLE, computeGhostBallAim } from "../shared/poolPhysics.js";
import type { Ball, Pocket, Vec2 } from "../shared/types.js";

export const BALL_COLORS: Record<number, string> = {
  0: "#f8fafc",
  1: "#facc15", 2: "#2563eb", 3: "#dc2626", 4: "#7c3aed",
  5: "#f97316", 6: "#15803d", 7: "#7f1d1d", 8: "#111827",
  9: "#facc15", 10: "#2563eb", 11: "#dc2626", 12: "#7c3aed",
  13: "#f97316", 14: "#15803d", 15: "#7f1d1d",
};

export interface RenderState {
  balls: Ball[];
  pockets: Pocket[];
  aimDir: Vec2;
  pullRatio: number;
  spin: Vec2;
  canShoot: boolean;
  showGuideline: boolean;
  isBallInHand: boolean;
  kitchenOnly: boolean;
  cueDragValid: boolean;
  cueTrail: Vec2[];
}

export class PoolRenderer {
  private ctx: CanvasRenderingContext2D;
  private width = 800;
  private height = 400;
  private scale = 280;
  private centerX = 400;
  private centerY = 200;
  private marginFactor = 0.14;
  private ballPhase = new Map<number, { u: number; v: number }>();

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D tidak didukung.");
    this.ctx = ctx;
  }

  resize(availW: number, availH: number): void {
    const totalRatioW = TABLE.W + this.marginFactor * 2;
    const totalRatioH = TABLE.H + this.marginFactor * 2;
    const scale = Math.min(availW / totalRatioW, availH / totalRatioH);
    const cssW = Math.max(280, Math.floor(totalRatioW * scale));
    const cssH = Math.max(150, Math.floor(totalRatioH * scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.floor(cssW * dpr);
    this.canvas.height = Math.floor(cssH * dpr);

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = cssW;
    this.height = cssH;
    this.scale = scale;
    this.centerX = cssW / 2;
    this.centerY = cssH / 2;
  }

  toScreen(p: Vec2): Vec2 {
    return { x: this.centerX + p.x * this.scale, y: this.centerY - p.y * this.scale };
  }

  toWorld(sx: number, sy: number): Vec2 {
    return { x: (sx - this.centerX) / this.scale, y: -(sy - this.centerY) / this.scale };
  }

  getScale(): number {
    return this.scale;
  }

  advanceBallVisuals(balls: Ball[], dt: number): void {
    for (const b of balls) {
      if (b.pocketed) continue;
      let ph = this.ballPhase.get(b.id);
      if (!ph) { ph = { u: 0, v: 0 }; this.ballPhase.set(b.id, ph); }
      ph.u = (ph.u + b.omega.y * dt * 0.45) % (Math.PI * 2);
      ph.v = (ph.v - b.omega.x * dt * 0.45) % (Math.PI * 2);
    }
  }

  render(st: RenderState): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const hw = (TABLE.W / 2) * this.scale;
    const hh = (TABLE.H / 2) * this.scale;
    const railW = this.marginFactor * this.scale * 0.92;

    ctx.fillStyle = "#3f2616";
    this.roundRect(this.centerX - hw - railW, this.centerY - hh - railW, (hw + railW) * 2, (hh + railW) * 2, railW * 0.55);
    ctx.fill();
    ctx.strokeStyle = "#6c4327";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#0e5a3b";
    this.roundRect(this.centerX - hw - railW * 0.25, this.centerY - hh - railW * 0.25, (hw + railW * 0.25) * 2, (hh + railW * 0.25) * 2, 10);
    ctx.fill();

    const feltGrad = ctx.createRadialGradient(
      this.centerX, this.centerY, hw * 0.1,
      this.centerX, this.centerY, hw * 1.15
    );
    feltGrad.addColorStop(0, "#1c9460");
    feltGrad.addColorStop(1, "#116641");
    ctx.fillStyle = feltGrad;
    ctx.fillRect(this.centerX - hw, this.centerY - hh, hw * 2, hh * 2);

    const hsX = this.centerX + HEAD_STRING_X * this.scale;
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(hsX, this.centerY - hh);
    ctx.lineTo(hsX, this.centerY + hh);
    ctx.stroke();
    ctx.restore();

    if (st.isBallInHand && st.kitchenOnly) {
      ctx.fillStyle = "rgba(250, 204, 21, 0.08)";
      ctx.fillRect(this.centerX - hw, this.centerY - hh, hsX - (this.centerX - hw), hh * 2);
    }

    ctx.fillStyle = "#d9c29c";
    for (let i = 1; i <= 7; i++) {
      if (i === 4) continue;
      const sx = this.centerX - hw + (hw * 2 * i) / 8;
      ctx.beginPath();
      ctx.arc(sx, this.centerY - hh - railW * 0.58, 2.4, 0, Math.PI * 2);
      ctx.arc(sx, this.centerY + hh + railW * 0.58, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pk of st.pockets) {
      const sp = this.toScreen(pk.pos);
      const pr = pk.r * this.scale * 1.02;
      ctx.fillStyle = "#080c0a";
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(180, 145, 92, 0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (st.cueTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      st.cueTrail.forEach((p, idx) => {
        const sp = this.toScreen(p);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    const cue = st.balls.find((b) => b.id === 0);
    if (st.showGuideline && cue && !cue.pocketed) {
      const aim = computeGhostBallAim(st.balls, st.aimDir.x, st.aimDir.y);
      const sc = this.toScreen(cue.pos);
      const sg = this.toScreen(aim.cueContactPos);
      const rPx = TABLE.R * this.scale;

      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.78)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y);
      ctx.lineTo(sg.x, sg.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sg.x, sg.y, rPx, 0, Math.PI * 2);
      ctx.stroke();

      if (aim.objectDir) {
        const lenObj = 0.30 * this.scale;
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sg.x, sg.y);
        ctx.lineTo(sg.x + aim.objectDir.x * lenObj, sg.y - aim.objectDir.y * lenObj);
        ctx.stroke();
      }

      if (aim.cueDeflectDir) {
        const lenCue = 0.16 * this.scale;
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sg.x, sg.y);
        ctx.lineTo(sg.x + aim.cueDeflectDir.x * lenCue, sg.y - aim.cueDeflectDir.y * lenCue);
        ctx.stroke();
      }
      ctx.restore();
    }

    const rPx = TABLE.R * this.scale;
    for (const b of st.balls) {
      if (b.pocketed) continue;
      const sp = this.toScreen(b.pos);

      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(sp.x + rPx * 0.18, sp.y + rPx * 0.22, rPx * 1.02, rPx * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();

      this.drawBall(b.id, sp.x, sp.y, rPx);

      if (b.id === 0 && st.isBallInHand && st.canShoot) {
        ctx.strokeStyle = st.cueDragValid ? "rgba(250,204,21,0.9)" : "rgba(239,68,68,0.95)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rPx + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (st.showGuideline && cue && !cue.pocketed) {
      const sc = this.toScreen(cue.pos);
      const bx = -st.aimDir.x;
      const by = st.aimDir.y;
      const gap = rPx + 9 + st.pullRatio * this.scale * 0.24;
      const stickLen = this.scale * 0.85;

      const x1 = sc.x + bx * gap;
      const y1 = sc.y + by * gap;
      const x2 = sc.x + bx * (gap + stickLen);
      const y2 = sc.y + by * (gap + stickLen);

      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = Math.max(4, rPx * 0.45);
      ctx.beginPath();
      ctx.moveTo(x1 + 3, y1 + 4);
      ctx.lineTo(x2 + 3, y2 + 4);
      ctx.stroke();

      const stickGrad = ctx.createLinearGradient(x1, y1, x2, y2);
      stickGrad.addColorStop(0, "#38bdf8");
      stickGrad.addColorStop(0.03, "#f8fafc");
      stickGrad.addColorStop(0.05, "#e7c697");
      stickGrad.addColorStop(0.55, "#b47b44");
      stickGrad.addColorStop(1, "#3b2112");
      ctx.strokeStyle = stickGrad;
      ctx.lineWidth = Math.max(4, rPx * 0.42);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBall(id: number, cx: number, cy: number, r: number): void {
    const ctx = this.ctx;
    const color = BALL_COLORS[id] || "#fff";
    const isStripe = id >= 9 && id <= 15;
    const ph = this.ballPhase.get(id) ?? { u: 0, v: 0 };
    const offX = Math.sin(ph.u) * r * 0.35;
    const offY = Math.sin(ph.v) * r * 0.35;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    if (isStripe) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = color;
      ctx.fillRect(cx - r, cy - r * 0.56 + offY * 0.4, r * 2, r * 1.12);
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    if (id > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx + offX * 0.45, cy + offY * 0.45, r * 0.44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#111827";
      ctx.font = `700 ${Math.max(7, Math.floor(r * 0.56))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(id), cx + offX * 0.45, cy + offY * 0.45 + 0.5);
    }

    const gloss = ctx.createRadialGradient(
      cx - r * 0.32, cy - r * 0.34, r * 0.05,
      cx, cy, r * 1.05
    );
    gloss.addColorStop(0, "rgba(255,255,255,0.58)");
    gloss.addColorStop(0.32, "rgba(255,255,255,0.12)");
    gloss.addColorStop(1, "rgba(0,0,0,0.28)");
    ctx.fillStyle = gloss;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
