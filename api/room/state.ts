import { otherPlayer } from "../../src/shared/rules.js";
import {
  CAS_SET_ROOM_LUA,
  ROOM_TTL_SEC,
  TURN_DURATION_MS,
  getRedis,
  jsonResponse,
  roomKey,
} from "../_lib/redis.js";
import { toPublicRoom, type StoredRoom } from "../_lib/roomTypes.js";

export async function GET(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const url = new URL(request.url);
    const code = (url.searchParams.get("code") ?? "").trim().toUpperCase();
    const token = url.searchParams.get("token") ?? "";
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      return jsonResponse({ error: "Kode room tidak valid." }, 400);
    }

    const key = roomKey(code);
    const raw = await redis.get<StoredRoom | string>(key);
    if (!raw) {
      return jsonResponse({ error: "Room tidak ditemukan." }, 404);
    }

    const room: StoredRoom = typeof raw === "string" ? JSON.parse(raw) : raw;
    const now = Date.now();
    const role = token && token === room.tokens.p1 ? "p1" : token && token === room.tokens.p2 ? "p2" : "spectator";

    if (room.status === "playing" && now > room.turnDeadlineAt + 3000) {
      const prevSeq = room.shotSeq;
      const nextTurn = otherPlayer(room.rules.turn);
      room.shotSeq = prevSeq + 1;
      room.rules = {
        ...room.rules,
        turn: nextTurn,
        ballInHand: true,
        kitchenOnly: room.rules.phase === "BREAK",
        lastMessage: "Waktu giliran habis — Ball-in-Hand untuk lawan!",
      };
      room.aimPreview = null;
      room.turnDeadlineAt = now + TURN_DURATION_MS;
      room.updatedAt = now;
      await redis.eval(CAS_SET_ROOM_LUA, [key], [
        String(prevSeq),
        JSON.stringify(room),
        String(ROOM_TTL_SEC),
      ]);
    }

    return jsonResponse({
      room: toPublicRoom(room),
      role,
      serverTime: now,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
}
