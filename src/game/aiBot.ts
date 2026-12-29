import { TABLE, computeGhostBallAim } from "../shared/poolPhysics.js";
import { ballGroupOf, lowestBallId } from "../shared/rules.js";
import type { AiDifficulty, Ball, BallGroup, CueShotInput, GameType, Pocket } from "../shared/types.js";

function isPathClear(balls: Ball[], x1: number, y1: number, x2: number, y2: number, ignoreIds: number[]): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return false;

  for (const b of balls) {
    if (b.pocketed || ignoreIds.includes(b.id)) continue;
    const t = Math.max(0, Math.min(1, ((b.pos.x - x1) * vx + (b.pos.y - y1) * vy) / lenSq));
    const px = x1 + vx * t;
    const py = y1 + vy * t;
    if (Math.hypot(b.pos.x - px, b.pos.y - py) < 2 * TABLE.R * 0.96) {
      return false;
    }
  }
  return true;
}

export function chooseAiShot(
  balls: Ball[],
  pockets: Pocket[],
  group: BallGroup | null,
  difficulty: AiDifficulty,
  isBreak: boolean,
  gameType: GameType = "8"
): CueShotInput {
  const cue = balls.find((b) => b.id === 0)!;

  if (isBreak) {
    const spread = difficulty === "easy" ? 0.08 : difficulty === "medium" ? 0.04 : 0.015;
    return {
      dirX: 1,
      dirY: (Math.random() - 0.5) * spread,
      power: difficulty === "easy" ? 0.78 : 0.96,
      spinX: 0,
      spinY: 0.25,
      maxSpeed: TABLE.DEFAULT_MAX_SPEED,
      maxSpinRatio: TABLE.DEFAULT_MAX_SPIN_RATIO,
    };
  }

  const ownBalls = gameType === "9"
    ? (() => { const lo = lowestBallId(balls); return lo === null ? [] : balls.filter((b) => !b.pocketed && b.id === lo); })()
    : group
      ? balls.filter((b) => !b.pocketed && ballGroupOf(b.id) === group)
      : [];
  const targets = gameType === "9"
    ? ownBalls
    : group
      ? ownBalls.length > 0
        ? ownBalls
        : balls.filter((b) => !b.pocketed && b.id === 8)
      : balls.filter((b) => !b.pocketed && b.id !== 0 && b.id !== 8);

  let bestScore = -Infinity;
  let bestDirX = 1;
  let bestDirY = 0;
  let bestPower = 0.55;

  for (const target of targets) {
    for (const pk of pockets) {
      const toPx = pk.pos.x - target.pos.x;
      const toPy = pk.pos.y - target.pos.y;
      const distTP = Math.hypot(toPx, toPy);
      if (distTP < 1e-4) continue;
      const ux = toPx / distTP;
      const uy = toPy / distTP;

      const ghostX = target.pos.x - ux * (2 * TABLE.R);
      const ghostY = target.pos.y - uy * (2 * TABLE.R);

      const toGx = ghostX - cue.pos.x;
      const toGy = ghostY - cue.pos.y;
      const distCG = Math.hypot(toGx, toGy);
      if (distCG < 1e-4) continue;
      const dx = toGx / distCG;
      const dy = toGy / distCG;

      const cosCut = dx * ux + dy * uy;
      if (cosCut < 0.30) continue;

      if (!isPathClear(balls, cue.pos.x, cue.pos.y, ghostX, ghostY, [0, target.id])) continue;
      if (!isPathClear(balls, target.pos.x, target.pos.y, pk.pos.x, pk.pos.y, [0, target.id])) continue;

      const aimCheck = computeGhostBallAim(balls, dx, dy);
      if (aimCheck.hitBallId !== target.id) continue;

      const score = cosCut * 3.0 - distCG * 0.65 - distTP * 0.75;
      if (score > bestScore) {
        bestScore = score;
        bestDirX = dx;
        bestDirY = dy;
        bestPower = Math.max(0.35, Math.min(0.88, 0.32 + (distCG + distTP) * 0.23));
      }
    }
  }

  if (bestScore === -Infinity && targets.length > 0) {
    const t = targets[0];
    const d = Math.hypot(t.pos.x - cue.pos.x, t.pos.y - cue.pos.y) || 1;
    bestDirX = (t.pos.x - cue.pos.x) / d;
    bestDirY = (t.pos.y - cue.pos.y) / d;
    bestPower = 0.52;
  }

  const angleErrDeg = difficulty === "easy" ? 5.5 : difficulty === "medium" ? 2.1 : 0.45;
  const errRad = ((Math.random() - 0.5) * 2 * angleErrDeg * Math.PI) / 180;
  const cos = Math.cos(errRad);
  const sin = Math.sin(errRad);

  return {
    dirX: bestDirX * cos - bestDirY * sin,
    dirY: bestDirX * sin + bestDirY * cos,
    power: Math.max(0.25, Math.min(0.95, bestPower + (Math.random() - 0.5) * (difficulty === "easy" ? 0.2 : 0.08))),
    spinX: 0,
    spinY: 0,
    maxSpeed: TABLE.DEFAULT_MAX_SPEED,
    maxSpinRatio: TABLE.DEFAULT_MAX_SPIN_RATIO,
  };
}
