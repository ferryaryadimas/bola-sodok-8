import type { Ball, CueShotInput, GameType, Pocket, RailSegment, ShotTelemetry, Vec2 } from "./types.js";

export interface GhostBallPreview {
  hitBallId: number | null;
  cueContactPos: Vec2;
  objectDir: Vec2 | null;
  cueDeflectDir: Vec2 | null;
}

export const TABLE = {
  W: 2.54,
  H: 1.27,
  R: 0.028575,
  G: 9.81,
  MU_SLIDE: 0.20,
  MU_ROLL: 0.014,
  MU_SPIN_Z: 0.85,
  E_BALL: 0.95,
  E_RAIL: 0.78,
  MU_RAIL: 0.22,
  MU_BALL_THROW: 0.04,
  EPS_V: 0.004,
  EPS_W: 0.05,
  MAX_SHOT_TIME: 14.0,
  DEFAULT_MAX_SPEED: 9.8,
  DEFAULT_MAX_SPIN_RATIO: 0.58,
} as const;

export const HEAD_STRING_X = -TABLE.W / 4;
export const FOOT_SPOT_X = TABLE.W / 4;

export function createTableGeometry(): { rails: RailSegment[]; pockets: Pocket[] } {
  const hw = TABLE.W / 2;
  const hh = TABLE.H / 2;
  const c = TABLE.R * 2.35;
  const s = TABLE.R * 1.85;

  const makeRail = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number): RailSegment => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    return {
      a: { x: ax, y: ay },
      b: { x: bx, y: by },
      normal: { x: nx, y: ny },
      tangent: { x: dx / len, y: dy / len },
      length: len,
    };
  };

  const rails: RailSegment[] = [
    makeRail(-hw + c, hh, -s, hh, 0, -1),
    makeRail(s, hh, hw - c, hh, 0, -1),
    makeRail(-hw + c, -hh, -s, -hh, 0, 1),
    makeRail(s, -hh, hw - c, -hh, 0, 1),
    makeRail(-hw, -hh + c, -hw, hh - c, 1, 0),
    makeRail(hw, -hh + c, hw, hh - c, -1, 0),
  ];

  const cOff = TABLE.R * 0.25;
  const sOff = TABLE.R * 0.90;
  const pockets: Pocket[] = [
    { id: 0, pos: { x: -hw - cOff, y: hh + cOff }, r: TABLE.R * 1.65 },
    { id: 1, pos: { x: 0, y: hh + sOff }, r: TABLE.R * 1.60 },
    { id: 2, pos: { x: hw + cOff, y: hh + cOff }, r: TABLE.R * 1.65 },
    { id: 3, pos: { x: -hw - cOff, y: -hh - cOff }, r: TABLE.R * 1.65 },
    { id: 4, pos: { x: 0, y: -hh - sOff }, r: TABLE.R * 1.60 },
    { id: 5, pos: { x: hw + cOff, y: -hh - cOff }, r: TABLE.R * 1.65 },
  ];

  return { rails, pockets };
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function createNineRack(rand: () => number): Ball[] {
  const dx = 2 * TABLE.R * 0.8660254 + 0.0003;
  const dy = 2 * TABLE.R + 0.0003;
  const shuffle = (arr: number[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  };
  const rest = [2, 3, 4, 5, 6, 7, 8];
  shuffle(rest);
  const balls: Ball[] = [
    { id: 0, pos: { x: HEAD_STRING_X, y: 0 }, vel: { x: 0, y: 0 }, omega: { x: 0, y: 0, z: 0 }, pocketed: false },
    { id: 1, pos: { x: FOOT_SPOT_X, y: 0 }, vel: { x: 0, y: 0 }, omega: { x: 0, y: 0, z: 0 }, pocketed: false },
    { id: 9, pos: { x: FOOT_SPOT_X + 2 * dx, y: 0 }, vel: { x: 0, y: 0 }, omega: { x: 0, y: 0, z: 0 }, pocketed: false },
  ];
  const rows: Array<{ x: number; ys: number[] }> = [
    { x: FOOT_SPOT_X + dx, ys: [-dy / 2, dy / 2] },
    { x: FOOT_SPOT_X + 2 * dx, ys: [-dy, dy] },
    { x: FOOT_SPOT_X + 3 * dx, ys: [-dy / 2, dy / 2] },
    { x: FOOT_SPOT_X + 4 * dx, ys: [0] },
  ];
  let i = 0;
  for (const row of rows) {
    for (const y of row.ys) {
      balls.push({ id: rest[i++], pos: { x: row.x, y }, vel: { x: 0, y: 0 }, omega: { x: 0, y: 0, z: 0 }, pocketed: false });
    }
  }
  return balls;
}

export function createInitialRack(seed: number, gameType: GameType = "8"): Ball[] {
  const rand = mulberry32(seed);
  if (gameType === "9") return createNineRack(rand);
  const solids = [1, 2, 3, 4, 5, 6, 7];
  const stripes = [9, 10, 11, 12, 13, 14, 15];

  const shuffle = (arr: number[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  };
  shuffle(solids);
  shuffle(stripes);

  const cornerA = solids.pop()!;
  const cornerB = stripes.pop()!;
  const flipCorners = rand() > 0.5;
  const pool = [...solids, ...stripes];
  shuffle(pool);

  const balls: Ball[] = [
    { id: 0, pos: { x: HEAD_STRING_X, y: 0 }, vel: { x: 0, y: 0 }, omega: { x: 0, y: 0, z: 0 }, pocketed: false },
  ];

  const dx = 2 * TABLE.R * 0.8660254 + 0.0003;
  const dy = 2 * TABLE.R + 0.0003;

  for (let row = 0; row < 5; row++) {
    const x = FOOT_SPOT_X + row * dx;
    const startY = -(row * dy) / 2;
    for (let col = 0; col <= row; col++) {
      let id: number;
      if (row === 2 && col === 1) id = 8;
      else if (row === 4 && col === 0) id = flipCorners ? cornerB : cornerA;
      else if (row === 4 && col === 4) id = flipCorners ? cornerA : cornerB;
      else id = pool.pop()!;

      balls.push({
        id,
        pos: { x, y: startY + col * dy },
        vel: { x: 0, y: 0 },
        omega: { x: 0, y: 0, z: 0 },
        pocketed: false,
      });
    }
  }
  return balls;
}

export function cloneBalls(balls: Ball[]): Ball[] {
  return balls.map((b) => ({
    id: b.id,
    pos: { x: b.pos.x, y: b.pos.y },
    vel: { x: b.vel.x, y: b.vel.y },
    omega: { x: b.omega.x, y: b.omega.y, z: b.omega.z },
    pocketed: b.pocketed,
  }));
}

export function applyCueStrike(cue: Ball, input: CueShotInput): void {
  const len = Math.hypot(input.dirX, input.dirY) || 1;
  const dx = input.dirX / len;
  const dy = input.dirY / len;
  const p = Math.max(0.03, Math.min(1, input.power));
  const v0 = p * input.maxSpeed;

  cue.vel.x = dx * v0;
  cue.vel.y = dy * v0;

  const spinMag = Math.hypot(input.spinX, input.spinY);
  const scale = spinMag > 1 ? 1 / spinMag : 1;
  const a = input.spinX * scale * input.maxSpinRatio * TABLE.R;
  const b = input.spinY * scale * input.maxSpinRatio * TABLE.R;
  const spinFactor = 2.5 / (TABLE.R * TABLE.R);

  cue.omega.x = -dy * spinFactor * b * v0;
  cue.omega.y = dx * spinFactor * b * v0;
  cue.omega.z = spinFactor * a * v0;
}

function toiBallBall(a: Ball, b: Ball): number {
  const px = a.pos.x - b.pos.x;
  const py = a.pos.y - b.pos.y;
  const vx = a.vel.x - b.vel.x;
  const vy = a.vel.y - b.vel.y;
  const d = 2 * TABLE.R;

  const A = vx * vx + vy * vy;
  if (A < 1e-12) return Infinity;
  const B = 2 * (px * vx + py * vy);
  if (B >= 0) return Infinity;
  const C = px * px + py * py - d * d;
  if (C <= 0) return 0;

  const disc = B * B - 4 * A * C;
  if (disc < 0) return Infinity;
  return (-B - Math.sqrt(disc)) / (2 * A);
}

function toiBallPoint(ball: Ball, pt: Vec2): number {
  const px = ball.pos.x - pt.x;
  const py = ball.pos.y - pt.y;
  const vx = ball.vel.x;
  const vy = ball.vel.y;
  const A = vx * vx + vy * vy;
  if (A < 1e-12) return Infinity;
  const B = 2 * (px * vx + py * vy);
  if (B >= 0) return Infinity;
  const C = px * px + py * py - TABLE.R * TABLE.R;
  if (C <= 0) return 0;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return Infinity;
  return (-B - Math.sqrt(disc)) / (2 * A);
}

function toiBallRail(ball: Ball, rail: RailSegment): number {
  const vn = ball.vel.x * rail.normal.x + ball.vel.y * rail.normal.y;
  if (vn >= 0) return Infinity;
  const dist = (ball.pos.x - rail.a.x) * rail.normal.x + (ball.pos.y - rail.a.y) * rail.normal.y;
  if (dist < -TABLE.R) return Infinity;

  const t = dist <= TABLE.R ? 0 : (dist - TABLE.R) / -vn;
  const hitX = ball.pos.x + ball.vel.x * t - rail.a.x;
  const hitY = ball.pos.y + ball.vel.y * t - rail.a.y;
  const proj = hitX * rail.tangent.x + hitY * rail.tangent.y;
  return proj >= 0 && proj <= rail.length ? t : Infinity;
}

export interface PhysicsCallbacks {
  onBallHit?: (speed: number) => void;
  onRailHit?: (speed: number) => void;
  onPocket?: (ballId: number, pocketId: number) => void;
}

function resolveBallBall(a: Ball, b: Ball, tel: ShotTelemetry, cb?: PhysicsCallbacks): void {
  const dx = b.pos.x - a.pos.x;
  const dy = b.pos.y - a.pos.y;
  const dist = Math.hypot(dx, dy) || 1e-9;
  const nx = dx / dist;
  const ny = dy / dist;
  const tx = -ny;
  const ty = nx;

  const rvx = b.vel.x - a.vel.x;
  const rvy = b.vel.y - a.vel.y;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;

  const j = (-(1 + TABLE.E_BALL) * vn) / 2;
  a.vel.x -= j * nx;
  a.vel.y -= j * ny;
  b.vel.x += j * nx;
  b.vel.y += j * ny;

  const vt = rvx * tx + rvy * ty - TABLE.R * (a.omega.z + b.omega.z);
  const jtMax = TABLE.MU_BALL_THROW * j;
  const jt = Math.max(-jtMax, Math.min(jtMax, -vt / 2));
  a.vel.x -= jt * tx;
  a.vel.y -= jt * ty;
  b.vel.x += jt * tx;
  b.vel.y += jt * ty;
  const dwz = (2.5 / TABLE.R) * jt;
  a.omega.z += dwz;
  b.omega.z += dwz;

  const overlap = 2 * TABLE.R - dist;
  if (overlap > 0) {
    const push = overlap * 0.5005;
    a.pos.x -= nx * push;
    a.pos.y -= ny * push;
    b.pos.x += nx * push;
    b.pos.y += ny * push;
  }

  const impact = Math.abs(vn);
  tel.maxImpactSpeed = Math.max(tel.maxImpactSpeed, impact);
  if (tel.firstHitBallId === null && (a.id === 0 || b.id === 0)) {
    tel.firstHitBallId = a.id === 0 ? b.id : a.id;
  }
  cb?.onBallHit?.(impact);
}

function resolveBallNormalWall(ball: Ball, nx: number, ny: number, tel: ShotTelemetry, cb?: PhysicsCallbacks): void {
  const tx = -ny;
  const ty = nx;
  const vn = ball.vel.x * nx + ball.vel.y * ny;
  if (vn >= 0) return;

  const vt = ball.vel.x * tx + ball.vel.y * ty;
  const newVn = -TABLE.E_RAIL * vn;

  const vContactT = vt - TABLE.R * ball.omega.z;
  const maxJt = TABLE.MU_RAIL * (1 + TABLE.E_RAIL) * Math.abs(vn);
  const dvt = Math.max(-maxJt, Math.min(maxJt, -(2 / 7) * vContactT));

  ball.vel.x = newVn * nx + (vt + dvt) * tx;
  ball.vel.y = newVn * ny + (vt + dvt) * ty;
  ball.omega.z -= (2.5 / TABLE.R) * dvt;

  const impact = Math.abs(vn);
  tel.maxImpactSpeed = Math.max(tel.maxImpactSpeed, impact);
  if (tel.firstHitBallId !== null) {
    tel.railHitAfterContact = true;
    if (!tel.railCountOnBreak.includes(ball.id)) {
      tel.railCountOnBreak.push(ball.id);
    }
  }
  cb?.onRailHit?.(impact);
}

function applyRollingFriction(ball: Ball, dt: number): void {
  const speed = Math.hypot(ball.vel.x, ball.vel.y);
  if (speed <= TABLE.EPS_V) {
    ball.vel.x = 0;
    ball.vel.y = 0;
    ball.omega.x = 0;
    ball.omega.y = 0;
    return;
  }
  const newSpeed = Math.max(0, speed - TABLE.MU_ROLL * TABLE.G * dt);
  const ratio = newSpeed / speed;
  ball.vel.x *= ratio;
  ball.vel.y *= ratio;
  ball.omega.y = ball.vel.x / TABLE.R;
  ball.omega.x = -ball.vel.y / TABLE.R;
}

function advanceBall(ball: Ball, dt: number): void {
  if (ball.pocketed) return;
  ball.pos.x += ball.vel.x * dt;
  ball.pos.y += ball.vel.y * dt;

  const slipX = ball.vel.x - TABLE.R * ball.omega.y;
  const slipY = ball.vel.y + TABLE.R * ball.omega.x;
  const slipMag = Math.hypot(slipX, slipY);

  if (slipMag > 1e-4) {
    const tToRoll = (2 * slipMag) / (7 * TABLE.MU_SLIDE * TABLE.G);
    const tSlide = Math.min(dt, tToRoll);
    const ux = slipX / slipMag;
    const uy = slipY / slipMag;
    const dv = TABLE.MU_SLIDE * TABLE.G * tSlide;

    ball.vel.x -= dv * ux;
    ball.vel.y -= dv * uy;
    ball.omega.x -= (2.5 * dv * uy) / TABLE.R;
    ball.omega.y += (2.5 * dv * ux) / TABLE.R;

    const tRemain = dt - tSlide;
    if (tRemain > 0) applyRollingFriction(ball, tRemain);
  } else {
    applyRollingFriction(ball, dt);
  }

  const dwz = TABLE.MU_SPIN_Z * dt;
  ball.omega.z = Math.abs(ball.omega.z) <= dwz ? 0 : ball.omega.z - Math.sign(ball.omega.z) * dwz;
}

export function allBallsStopped(balls: Ball[]): boolean {
  return balls.every(
    (b) =>
      b.pocketed ||
      (Math.hypot(b.vel.x, b.vel.y) < TABLE.EPS_V &&
        Math.hypot(b.omega.x, b.omega.y, b.omega.z) < TABLE.EPS_W)
  );
}

export function createEmptyTelemetry(): ShotTelemetry {
  return {
    firstHitBallId: null,
    pocketedIds: [],
    railHitAfterContact: false,
    railCountOnBreak: [],
    maxImpactSpeed: 0,
    stepsTaken: 0,
  };
}

export function stepPhysicsFrame(
  balls: Ball[],
  rails: RailSegment[],
  pockets: Pocket[],
  frameDt: number,
  tel: ShotTelemetry,
  cb?: PhysicsCallbacks
): void {
  let remaining = frameDt;
  let guard = 0;

  while (remaining > 1e-6 && guard++ < 32) {
    let minT = remaining;
    let event:
      | { kind: "bb"; a: Ball; b: Ball }
      | { kind: "rail"; ball: Ball; rail: RailSegment }
      | { kind: "jaw"; ball: Ball; pt: Vec2 }
      | null = null;

    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;

      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;
        const t = toiBallBall(a, b);
        if (t < minT) { minT = t; event = { kind: "bb", a, b }; }
      }

      for (const rail of rails) {
        const t = toiBallRail(a, rail);
        if (t < minT) { minT = t; event = { kind: "rail", ball: a, rail }; }
        for (const pt of [rail.a, rail.b]) {
          const tj = toiBallPoint(a, pt);
          if (tj < minT) { minT = tj; event = { kind: "jaw", ball: a, pt }; }
        }
      }
    }

    for (const b of balls) advanceBall(b, minT);
    remaining -= minT;

    if (event) {
      if (event.kind === "bb") resolveBallBall(event.a, event.b, tel, cb);
      else if (event.kind === "rail") resolveBallNormalWall(event.ball, event.rail.normal.x, event.rail.normal.y, tel, cb);
      else {
        const dx = event.ball.pos.x - event.pt.x;
        const dy = event.ball.pos.y - event.pt.y;
        const d = Math.hypot(dx, dy) || 1;
        resolveBallNormalWall(event.ball, dx / d, dy / d, tel, cb);
      }
    }

    for (const b of balls) {
      if (b.pocketed) continue;
      for (const pk of pockets) {
        if (Math.hypot(b.pos.x - pk.pos.x, b.pos.y - pk.pos.y) < pk.r) {
          b.pocketed = true;
          b.vel = { x: 0, y: 0 };
          b.omega = { x: 0, y: 0, z: 0 };
          tel.pocketedIds.push({ ballId: b.id, pocketId: pk.id });
          cb?.onPocket?.(b.id, pk.id);
          break;
        }
      }
    }
    tel.stepsTaken++;
  }
}

export function simulateFullShot(
  balls: Ball[],
  rails: RailSegment[],
  pockets: Pocket[],
  input: CueShotInput
): ShotTelemetry {
  const cue = balls.find((b) => b.id === 0)!;
  applyCueStrike(cue, input);
  const tel = createEmptyTelemetry();
  const dt = 1 / 120;
  let elapsed = 0;

  while (elapsed < TABLE.MAX_SHOT_TIME && !allBallsStopped(balls)) {
    stepPhysicsFrame(balls, rails, pockets, dt, tel);
    elapsed += dt;
  }

  for (const b of balls) {
    b.vel.x = 0;
    b.vel.y = 0;
    b.omega.x = 0;
    b.omega.y = 0;
    b.omega.z = 0;
  }
  return tel;
}

export function computeGhostBallAim(balls: Ball[], dirX: number, dirY: number): GhostBallPreview {
  const cue = balls.find((b) => b.id === 0)!;
  const len = Math.hypot(dirX, dirY) || 1;
  const dx = dirX / len;
  const dy = dirY / len;

  const hw = TABLE.W / 2 - TABLE.R;
  const hh = TABLE.H / 2 - TABLE.R;
  let maxWallT = 3.0;
  if (dx > 1e-6) maxWallT = Math.min(maxWallT, (hw - cue.pos.x) / dx);
  if (dx < -1e-6) maxWallT = Math.min(maxWallT, (-hw - cue.pos.x) / dx);
  if (dy > 1e-6) maxWallT = Math.min(maxWallT, (hh - cue.pos.y) / dy);
  if (dy < -1e-6) maxWallT = Math.min(maxWallT, (-hh - cue.pos.y) / dy);

  let bestT = Math.max(0.05, maxWallT);
  let hitBall: Ball | null = null;
  const D = 2 * TABLE.R;

  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ocX = cue.pos.x - b.pos.x;
    const ocY = cue.pos.y - b.pos.y;
    const B = 2 * (ocX * dx + ocY * dy);
    const C = ocX * ocX + ocY * ocY - D * D;
    const disc = B * B - 4 * C;
    if (disc >= 0) {
      const t = (-B - Math.sqrt(disc)) / 2;
      if (t > 0 && t < bestT) {
        bestT = t;
        hitBall = b;
      }
    }
  }

  const ghostPos = { x: cue.pos.x + dx * bestT, y: cue.pos.y + dy * bestT };
  if (!hitBall) {
    return { hitBallId: null, cueContactPos: ghostPos, objectDir: null, cueDeflectDir: null };
  }

  const nx = (hitBall.pos.x - ghostPos.x) / D;
  const ny = (hitBall.pos.y - ghostPos.y) / D;
  let tx = -ny;
  let ty = nx;
  if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; }

  return {
    hitBallId: hitBall.id,
    cueContactPos: ghostPos,
    objectDir: { x: nx, y: ny },
    cueDeflectDir: { x: tx, y: ty },
  };
}

export function isValidCuePlacement(balls: Ball[], pos: Vec2, kitchenOnly: boolean): boolean {
  const hw = TABLE.W / 2 - TABLE.R - 0.002;
  const hh = TABLE.H / 2 - TABLE.R - 0.002;
  const maxX = kitchenOnly ? HEAD_STRING_X - TABLE.R * 0.1 : hw;
  if (pos.x < -hw || pos.x > maxX || pos.y < -hh || pos.y > hh) return false;

  const minD = 2 * TABLE.R + 0.002;
  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    if (Math.hypot(pos.x - b.pos.x, pos.y - b.pos.y) < minD) return false;
  }
  return true;
}

export function findSafeCueRespawn(balls: Ball[], kitchenOnly: boolean): Vec2 {
  const preferred: Vec2[] = [
    { x: HEAD_STRING_X, y: 0 },
    { x: HEAD_STRING_X - 0.15, y: 0.2 },
    { x: HEAD_STRING_X - 0.15, y: -0.2 },
    { x: HEAD_STRING_X - 0.35, y: 0 },
  ];
  for (const p of preferred) {
    if (isValidCuePlacement(balls, p, kitchenOnly)) return p;
  }
  for (let gx = -1.1; gx <= (kitchenOnly ? HEAD_STRING_X - 0.04 : 1.1); gx += 0.08) {
    for (let gy = -0.52; gy <= 0.52; gy += 0.08) {
      const p = { x: gx, y: gy };
      if (isValidCuePlacement(balls, p, kitchenOnly)) return p;
    }
  }
  return { x: -0.9, y: 0 };
}

export function respawnBall(balls: Ball[], id: number): void {
  const target = balls.find((b) => b.id === id);
  if (!target) return;
  for (let x = FOOT_SPOT_X; x <= TABLE.W / 2 - 0.08; x += 0.065) {
    const pos = { x, y: 0 };
    const blocked = balls.some(
      (b) => b.id !== id && !b.pocketed && Math.hypot(pos.x - b.pos.x, pos.y - b.pos.y) < 2 * TABLE.R + 0.002
    );
    if (!blocked) {
      target.pos = pos;
      target.pocketed = false;
      target.vel = { x: 0, y: 0 };
      target.omega = { x: 0, y: 0, z: 0 };
      return;
    }
  }
}

export function respawnEightBall(balls: Ball[]): void {
  respawnBall(balls, 8);
}
