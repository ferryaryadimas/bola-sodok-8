import {
  TABLE,
  cloneBalls,
  createTableGeometry,
  isValidCuePlacement,
  simulateFullShot,
} from "../../src/shared/poolPhysics.js";
import { evaluateShotRules } from "../../src/shared/rules.js";
import type { CueShotInput } from "../../src/shared/types.js";
import {
  CAS_SET_ROOM_LUA,
  ROOM_TTL_SEC,
  TURN_DURATION_MS,
  getRedis,
  jsonResponse,
  roomKey,
} from "../_lib/redis.js";
import { toPublicRoom, type StoredRoom } from "../_lib/roomTypes.js";

const { rails, pockets } = createTableGeometry();

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const body = (await request.json().catch(() => ({}))) as {
      roomCode?: string;
      token?: string;
      shotSeq?: number;
      dirX?: number;
      dirY?: number;
      power?: number;
      spinX?: number;
      spinY?: number;
      cuePos?: { x: number; y: number };
    };

    const code = String(body.roomCode ?? "").trim().toUpperCase();
    if (!code || !body.token) return jsonResponse({ error: "Unauthorized" }, 401);

    const key = roomKey(code);
    const raw = await redis.get<StoredRoom | string>(key);
    if (!raw) return jsonResponse({ error: "Room tidak ditemukan." }, 404);
    const room: StoredRoom = typeof raw === "string" ? JSON.parse(raw) : raw;

    const role = body.token === room.tokens.p1 ? "p1" : body.token === room.tokens.p2 ? "p2" : null;
    if (!role) return jsonResponse({ error: "Token pemain tidak valid." }, 403);
    if (room.status !== "playing") return jsonResponse({ error: "Pertandingan tidak sedang aktif." }, 409);
    if (room.rules.turn !== role) return jsonResponse({ error: "Bukan giliran kamu." }, 409);
    if (body.shotSeq !== room.shotSeq + 1) {
      return jsonResponse({ error: "Sinkronisasi tembakan usang.", room: toPublicRoom(room) }, 409);
    }

    const startBalls = cloneBalls(room.balls);
    const cue = startBalls.find((b) => b.id === 0)!;
    if (room.rules.ballInHand && body.cuePos) {
      if (isValidCuePlacement(startBalls, body.cuePos, room.rules.kitchenOnly)) {
        cue.pos = { x: body.cuePos.x, y: body.cuePos.y };
        cue.pocketed = false;
      }
    }

    const len = Math.hypot(Number(body.dirX) || 0, Number(body.dirY) || 0) || 1;
    const spinX = Math.max(-1, Math.min(1, Number(body.spinX) || 0));
    const spinY = Math.max(-1, Math.min(1, Number(body.spinY) || 0));
    const spinMag = Math.hypot(spinX, spinY);
    const spinScale = spinMag > 1 ? 1 / spinMag : 1;

    const input: CueShotInput = {
      dirX: (Number(body.dirX) || 1) / len,
      dirY: (Number(body.dirY) || 0) / len,
      power: Math.max(0.03, Math.min(1, Number(body.power) || 0.2)),
      spinX: spinX * spinScale,
      spinY: spinY * spinScale,
      maxSpeed: TABLE.DEFAULT_MAX_SPEED,
      maxSpinRatio: TABLE.DEFAULT_MAX_SPIN_RATIO,
    };

    const ballsAfter = cloneBalls(startBalls);
    const telemetry = simulateFullShot(ballsAfter, rails, pockets, input);
    const nextRules = evaluateShotRules(room.rules, startBalls, ballsAfter, telemetry);

    const prevSeq = room.shotSeq;
    const now = Date.now();
    room.shotSeq = prevSeq + 1;
    room.balls = ballsAfter;
    room.rules = nextRules;
    room.status = nextRules.phase === "GAME_OVER" ? "finished" : "playing";
    room.aimPreview = null;
    room.lastShot = {
      shotSeq: room.shotSeq,
      shooter: role,
      input,
      cueStartPos: { x: cue.pos.x, y: cue.pos.y },
      startBalls,
      finalBalls: ballsAfter,
      telemetry,
      nextState: nextRules,
    };
    room.players[role]!.lastSeenAt = now;
    room.turnDeadlineAt = now + TURN_DURATION_MS + 4500;
    room.updatedAt = now;

    const saved = await redis.eval(CAS_SET_ROOM_LUA, [key], [
      String(prevSeq),
      JSON.stringify(room),
      String(ROOM_TTL_SEC),
    ]);
    if (saved !== 1) {
      return jsonResponse({ error: "Konflik tembakan ganda, silakan sinkron ulang." }, 409);
    }

    return jsonResponse({ ok: true, room: toPublicRoom(room) });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
}
