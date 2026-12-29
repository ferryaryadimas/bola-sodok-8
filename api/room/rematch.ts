import { createInitialRack } from "../../src/shared/poolPhysics.js";
import { createInitialRules, otherPlayer } from "../../src/shared/rules.js";
import {
  CAS_SET_ROOM_LUA,
  ROOM_TTL_SEC,
  TURN_DURATION_MS,
  getRedis,
  jsonResponse,
  roomKey,
} from "../_lib/redis.js";
import { toPublicRoom, type StoredRoom } from "../_lib/roomTypes.js";

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const body = (await request.json().catch(() => ({}))) as { roomCode?: string; token?: string };
    const code = String(body.roomCode ?? "").trim().toUpperCase();
    if (!code || !body.token) return jsonResponse({ error: "Unauthorized" }, 401);

    const key = roomKey(code);
    const raw = await redis.get<StoredRoom | string>(key);
    if (!raw) return jsonResponse({ error: "Room tidak ditemukan." }, 404);
    const room: StoredRoom = typeof raw === "string" ? JSON.parse(raw) : raw;

    if (body.token !== room.tokens.p1 && body.token !== room.tokens.p2) {
      return jsonResponse({ error: "Forbidden" }, 403);
    }
    if (!room.players.p2) {
      return jsonResponse({ error: "Belum ada lawan di room ini." }, 409);
    }

    const prevSeq = room.shotSeq;
    const now = Date.now();
    const nextBreaker = otherPlayer(room.rules.winner ?? room.rules.turn);
    const seed = Math.floor(Math.random() * 2_000_000_000);

    room.shotSeq = prevSeq + 1;
    room.status = "playing";
    room.rackSeed = seed;
    const gameType = room.rules.gameType ?? "8";
    room.balls = createInitialRack(seed, gameType);
    room.rules = createInitialRules(nextBreaker, gameType);
    room.aimPreview = null;
    room.lastShot = null;
    room.turnDeadlineAt = now + TURN_DURATION_MS;
    room.updatedAt = now;

    await redis.eval(CAS_SET_ROOM_LUA, [key], [
      String(prevSeq),
      JSON.stringify(room),
      String(ROOM_TTL_SEC),
    ]);

    return jsonResponse({ ok: true, room: toPublicRoom(room) });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
}
