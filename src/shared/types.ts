export interface Vec2 { x: number; y: number }
export interface Vec3 { x: number; y: number; z: number }

export type PlayerId = "p1" | "p2";
export type BallGroup = "solid" | "stripe";
export type GamePhase = "BREAK" | "PLAYING" | "GAME_OVER";
export type GameMode = "local" | "ai" | "online";
export type AiDifficulty = "easy" | "medium" | "hard";
export type GameType = "8" | "9";

export interface Ball {
  id: number;
  pos: Vec2;
  vel: Vec2;
  omega: Vec3;
  pocketed: boolean;
}

export interface Pocket {
  id: number;
  pos: Vec2;
  r: number;
}

export interface RailSegment {
  a: Vec2;
  b: Vec2;
  normal: Vec2;
  tangent: Vec2;
  length: number;
}

export interface CueShotInput {
  dirX: number;
  dirY: number;
  power: number;
  spinX: number;
  spinY: number;
  maxSpeed: number;
  maxSpinRatio: number;
}

export interface ShotTelemetry {
  firstHitBallId: number | null;
  pocketedIds: Array<{ ballId: number; pocketId: number }>;
  railHitAfterContact: boolean;
  railCountOnBreak: number[];
  maxImpactSpeed: number;
  stepsTaken: number;
}

export interface MatchRulesState {
  gameType: GameType;
  phase: GamePhase;
  turn: PlayerId;
  groups: Record<PlayerId, BallGroup | null>;
  ballInHand: boolean;
  kitchenOnly: boolean;
  winner: PlayerId | null;
  endReason: string | null;
  lastMessage: string;
}

export interface AimPreview {
  dirX: number;
  dirY: number;
  pull: number;
  spinX: number;
  spinY: number;
  cuePos?: Vec2;
  updatedAt: number;
}

export interface ShotRecord {
  shotSeq: number;
  shooter: PlayerId;
  input: CueShotInput;
  cueStartPos: Vec2;
  startBalls: Ball[];
  finalBalls: Ball[];
  telemetry: ShotTelemetry;
  nextState: MatchRulesState;
}

export interface PublicPlayerInfo {
  name: string;
  lastSeenAt: number;
}

export interface PublicRoomState {
  code: string;
  status: "waiting" | "playing" | "finished";
  shotSeq: number;
  rackSeed: number;
  players: {
    p1: PublicPlayerInfo;
    p2: PublicPlayerInfo | null;
  };
  balls: Ball[];
  rules: MatchRulesState;
  aimPreview: AimPreview | null;
  lastShot: ShotRecord | null;
  turnDeadlineAt: number;
  updatedAt: number;
}
