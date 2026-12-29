import { HEAD_STRING_X, TABLE, computeGhostBallAim } from "../shared/poolPhysics.js";
import { isLegalFirstHit } from "../shared/rules.js";
import { CUES, CUE_H, CUE_W, getCueById, getCueSprite } from "./cues.js";
import type { Ball, MatchRulesState, Pocket, Vec2 } from "../shared/types.js";
import type { CueDef } from "./cues.js";

export const BALL_COLORS: Record<number, string> = {
  0: "#f8fafc",
  1: "#facc15", 2: "#2563eb", 3: "#dc2626", 4: "#7c3aed",
  5: "#f97316", 6: "#15803d", 7: "#7f1d1d", 8: "#111827",
  9: "#facc15", 10: "#2563eb", 11: "#dc2626", 12: "#7c3aed",
  13: "#f97316", 14: "#15803d", 15: "#7f1d1d",
};

export interface FeltTheme {
  id: string;
  name: string;
  short: string;
  cg: [string, string, string];
  f: [string, string, string];
}
export const FELT_THEMES: FeltTheme[] = [
  { id: "hijau", name: "Hijau Turnamen", short: "Hijau", cg: ["#0e5a3b", "#0b4a2b", "#084027"], f: ["#1c9460", "#116641", "#0c5535"] },
  { id: "biru", name: "Biru Arena", short: "Biru", cg: ["#0d5f8f", "#0a4f7c", "#083f66"], f: ["#2a9ad6", "#1a82bd", "#0f5a88"] },
  { id: "merah", name: "Merah Marun", short: "Marun", cg: ["#6e142a", "#570f22", "#470b1b"], f: ["#c0425e", "#9c2b47", "#6f1d33"] },
  { id: "ungu", name: "Ungu Royale", short: "Ungu", cg: ["#46205e", "#38184d", "#2c1240"], f: ["#8a48c0", "#6e33a6", "#4c2373"] },
  { id: "karbon", name: "Abu Karbon", short: "Karbon", cg: ["#222630", "#1a1d26", "#131720"], f: ["#4b5468", "#39404f", "#232936"] },
  { id: "tosca", name: "Tosca Sultan", short: "Tosca", cg: ["#0b4f4e", "#084140", "#063433"], f: ["#14a39e", "#0d8580", "#084f4d"] },
];

export interface FrameTheme {
  id: string;
  name: string;
  short: string;
  hi: string;
  mid: string;
  lo: string;
  edge: string;
}
export const FRAME_THEMES: FrameTheme[] = [
  { id: "klasik", name: "Kayu Klasik", short: "Klasik", hi: "#4a2c18", mid: "#3f2616", lo: "#241207", edge: "#6c4327" },
  { id: "walnut", name: "Walnut Gelap", short: "Walnut", hi: "#33200f", mid: "#26160a", lo: "#150c04", edge: "#54371f" },
  { id: "mahoni", name: "Mahoni Tua", short: "Mahoni", hi: "#57201c", mid: "#3f1512", lo: "#200a08", edge: "#7a322c" },
  { id: "eboni", name: "Eboni", short: "Eboni", hi: "#23262e", mid: "#181b21", lo: "#0d0f14", edge: "#3a3f4a" },
  { id: "marmer", name: "Marmer Putih", short: "Marmer", hi: "#b9c2d4", mid: "#8d97ac", lo: "#59637a", edge: "#e6ebf5" },
];

interface FxChip { kind: "chip"; x: number; y: number; vx: number; vy: number; size: number; rot: number; color: string; t: number }
interface FxFlash { kind: "flash"; x: number; y: number; t: number }
interface FxRing { kind: "ring"; x: number; y: number; t: number }
type Fx = FxChip | FxFlash | FxRing;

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
  rules: MatchRulesState | null;
  pointerScreen: Vec2 | null;
}

function rulesAllowPlacement(st: RenderState): boolean {
  return !st.rules || st.rules.phase !== "GAME_OVER";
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
  private felt: FeltTheme = FELT_THEMES[0];
  private frame: FrameTheme = FRAME_THEMES[0];
  private cue: CueDef = CUES[0];
  private fx: Fx[] = [];
  private sinks: Array<{ id: number; x: number; y: number; t: number }> = [];
  private fxLast = 0;

  setTable(feltId: string | null, frameId: string | null): void {
    this.felt = FELT_THEMES.find((f) => f.id === feltId) ?? FELT_THEMES[0];
    this.frame = FRAME_THEMES.find((f) => f.id === frameId) ?? FRAME_THEMES[0];
  }

  setCue(cueId: string | null): void {
    this.cue = getCueById(cueId);
  }

  spawnPocketFx(pos: Vec2, ballId: number): void {
    this.sinks.push({ id: ballId, x: pos.x, y: pos.y, t: 0 });
    const colors = ["#ffd75e", "#ffffff", "#ffd0a0", "#9fd8ff"];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 0.6 + Math.random() * 1.6;
      this.fx.push({
        kind: "chip",
        x: pos.x,
        y: pos.y,
        vx: Math.cos(a) * s * 2.6,
        vy: Math.sin(a) * s * 2.6 - 1.1,
        size: 2.4 + Math.random() * 3.4,
        rot: Math.random() * 3,
        color: colors[(Math.random() * colors.length) | 0],
        t: 0,
      });
    }
    this.fx.push({ kind: "flash", x: pos.x, y: pos.y, t: 0 });
    this.fx.push({ kind: "ring", x: pos.x, y: pos.y, t: 0 });
  }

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
    const nowMs = performance.now();
    const dtFx = this.fxLast ? Math.min(0.05, (nowMs - this.fxLast) / 1000) : 0.016;
    this.fxLast = nowMs;
    for (const s of this.sinks) s.t += dtFx / 0.42;
    this.sinks = this.sinks.filter((s) => s.t < 1);
    for (const e of this.fx) {
      e.t += dtFx / (e.kind === "chip" ? 0.9 : 0.62);
      if (e.kind === "chip") { e.vy += 4.6 * dtFx; e.x += e.vx * dtFx; e.y += e.vy * dtFx; }
    }
    this.fx = this.fx.filter((e) => e.t < 1);
    ctx.clearRect(0, 0, this.width, this.height);

    const hw = (TABLE.W / 2) * this.scale;
    const hh = (TABLE.H / 2) * this.scale;
    const railW = this.marginFactor * this.scale * 0.92;

    const F = this.frame;
    const FT = this.felt;
    const frameGrad = ctx.createLinearGradient(0, this.centerY - hh - railW, 0, this.centerY + hh + railW);
    frameGrad.addColorStop(0, F.hi);
    frameGrad.addColorStop(0.45, F.mid);
    frameGrad.addColorStop(1, F.lo);
    ctx.fillStyle = frameGrad;
    this.roundRect(this.centerX - hw - railW, this.centerY - hh - railW, (hw + railW) * 2, (hh + railW) * 2, railW * 0.55);
    ctx.fill();
    ctx.strokeStyle = F.edge;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = FT.cg[0];
    this.roundRect(this.centerX - hw - railW * 0.25, this.centerY - hh - railW * 0.25, (hw + railW * 0.25) * 2, (hh + railW * 0.25) * 2, 10);
    ctx.fill();

    const feltGrad = ctx.createRadialGradient(
      this.centerX, this.centerY, hw * 0.1,
      this.centerX, this.centerY, hw * 1.15
    );
    feltGrad.addColorStop(0, FT.f[0]);
    feltGrad.addColorStop(0.62, FT.f[1]);
    feltGrad.addColorStop(1, FT.f[2]);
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

    ctx.save();
    ctx.globalAlpha = 0.055;
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${Math.floor(this.scale * 0.052)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("C U E M A S T E R", this.centerX, this.centerY + hh - this.scale * 0.07);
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

      const hitId = aim.hitBallId;
      const legal = hitId === null || !st.rules ? true : isLegalFirstHit(st.rules, st.balls, hitId);
      const objColor = legal ? "#facc15" : "#ef4444";

      ctx.save();
      // garis bantu ala 8 Ball Pool: glow cyan tegas + inti putih, tanpa panah
      ctx.strokeStyle = "rgba(140,225,255,0.22)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y);
      ctx.lineTo(sg.x, sg.y);
      ctx.stroke();
      ctx.strokeStyle = "rgba(140,225,255,0.4)";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y);
      ctx.lineTo(sg.x, sg.y);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y);
      ctx.lineTo(sg.x, sg.y);
      ctx.stroke();

      // ghost ball: isi transparan + ring putih (merah bila kontak ilegal)
      ctx.fillStyle = legal ? "rgba(255,255,255,0.13)" : "rgba(239,68,68,0.16)";
      ctx.beginPath();
      ctx.arc(sg.x, sg.y, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = legal ? "rgba(255,255,255,0.9)" : "#ef4444";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sg.x, sg.y, rPx, 0, Math.PI * 2);
      ctx.stroke();

      // bola target ilegal: ring merah putus-putus + glow
      if (!legal && hitId !== null) {
        const hb = st.balls.find((b) => b.id === hitId);
        if (hb) {
          const hs = this.toScreen(hb.pos);
          ctx.strokeStyle = "rgba(239,68,68,0.35)";
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, rPx + 3.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, rPx + 3.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if (aim.objectDir) {
        const lenObj = 0.30 * this.scale;
        ctx.strokeStyle = objColor;
        ctx.globalAlpha = 0.95;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sg.x, sg.y);
        ctx.lineTo(sg.x + aim.objectDir.x * lenObj, sg.y - aim.objectDir.y * lenObj);
        ctx.stroke();
        ctx.globalAlpha = 1;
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

    // bola yang sedang tenggelam ke lubang: mengecil + menggelap
    for (const s of this.sinks) {
      const t = Math.min(1, s.t);
      const e = t * t;
      const sp2 = this.toScreen({ x: s.x, y: s.y });
      const sc2 = 1 - e * 0.74;
      ctx.save();
      ctx.globalAlpha = 1 - t * 0.35;
      this.drawBall(s.id, sp2.x, sp2.y, rPx * sc2);
      ctx.globalAlpha = 1;
      const dg = ctx.createRadialGradient(sp2.x, sp2.y, 1, sp2.x, sp2.y, rPx * sc2 * 1.15 + 1);
      dg.addColorStop(0, `rgba(0,0,0,${0.55 * t})`);
      dg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(sp2.x, sp2.y, rPx * sc2 * 1.15 + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // cue stick ala koleksi 8BP
    if (st.showGuideline && cue && !cue.pocketed) {
      const sc = this.toScreen(cue.pos);
      const drawLen = this.scale * 1.18;
      const drawH = drawLen * (CUE_H / CUE_W);
      const startGap = rPx + 10 + st.pullRatio * this.scale * 0.26;
      const ang = Math.atan2(-st.aimDir.y, st.aimDir.x);
      const spr = getCueSprite(this.cue);
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.rotate(ang);
      ctx.globalAlpha = 0.3;
      ctx.drawImage(spr, -startGap - drawLen + 5, -drawH / 2 + 3, drawLen, drawH);
      ctx.globalAlpha = 1;
      ctx.drawImage(spr, -startGap - drawLen, -drawH / 2, drawLen, drawH);
      ctx.restore();
    }

    // partikel FX (chip, kilat, ring emas) — koordinat layar
    for (const e of this.fx) {
      const t = Math.min(1, e.t);
      const a = 1 - t;
      const sp = this.toScreen({ x: e.x, y: e.y });
      if (e.kind === "chip") {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(e.rot + t * 7);
        ctx.globalAlpha = a;
        ctx.fillStyle = e.color;
        const sz = e.size * (1 - t * 0.35);
        ctx.fillRect(-sz, -sz * 0.6, sz * 2, sz * 1.2);
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (e.kind === "flash") {
        const fr = rPx * (1.1 + t * 2.6);
        const fg = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, fr);
        fg.addColorStop(0, `rgba(255,255,255,${0.5 * a})`);
        fg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, fr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = a * 0.6;
        ctx.strokeStyle = "#ffd75e";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rPx * (1.8 + t * 2.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // sarung tangan saat ball-in-hand (ala 8BP)
    if (st.isBallInHand && st.pointerScreen && rulesAllowPlacement(st)) {
      this.drawGlove(st.pointerScreen.x, st.pointerScreen.y, st.canShoot);
    }
  }

  private drawGlove(x: number, y: number, grab: boolean): void {
    const ctx = this.ctx;
    const s = Math.max(1.15, this.scale * 0.0058);
    ctx.save();
    ctx.translate(x, y - 8 * s);
    ctx.scale(s, s);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "#141210";
    ctx.lineJoin = "round";
    // manset biru + lis emas
    ctx.fillStyle = "#2456c8";
    this.roundRect(-9.5, 8.5, 19, 10.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffd75e";
    ctx.fillRect(-9.5, 12.2, 19, 2.3);
    // telapak
    ctx.fillStyle = "#f5f3ec";
    this.roundRect(-12.5, -6.2, 25, 16, 8.2);
    ctx.fill();
    ctx.stroke();
    // jari
    const fh = grab ? 6.5 : 11;
    for (let i = 0; i < 4; i++) {
      this.roundRect(-11.6 + i * 6.55, -5.2 - fh, 5.5, fh, 2.8);
      ctx.fill();
      ctx.stroke();
    }
    // jempol
    ctx.save();
    ctx.rotate(grab ? 0.85 : 0.5);
    this.roundRect(8.6, -1.2, 12, 6.6, 3.3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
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
