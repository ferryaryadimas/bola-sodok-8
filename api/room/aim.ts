import { ROOM_TTL_SEC, getRedis, jsonResponse, roomKey } from "../_lib/redis.js";
import type { StoredRoom } from "../_lib/roomTypes.js";

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const body = (await request.json().catch(() => ({}))) as {
      roomCode?: string;
      token?: string;
      dirX?: number;
      dirY?: number;
      pull?: number;
      spinX?: number;
      spinY?: number;
      cuePos?: { x: number; y: number };
    };
    const code = String(body.roomCode ?? "").trim().toUpperCase();
    if (!code || !body.token) return jsonResponse({ error: "Unauthorized" }, 401);

    const key = roomKey(code);
    const raw = await redis.get<StoredRoom | string>(key);
    if (!raw) return jsonResponse({ error: "Room tidak ditemukan" }, 404);
    const room: StoredRoom = typeof raw === "string" ? JSON.parse(raw) : raw;

    const role = body.token === room.tokens.p1 ? "p1" : body.token === room.tokens.p2 ? "p2" : null;
    if (!role || room.status !== "playing" || room.rules.turn !== role) {
      return jsonResponse({ ok: false }, 200);
    }

    const now = Date.now();
    room.aimPreview = {
      dirX: Number(body.dirX) || 1,
      dirY: Number(body.dirY) || 0,
      pull: Math.max(0, Math.min(1, Number(body.pull) || 0)),
      spinX: Math.max(-1, Math.min(1, Number(body.spinX) || 0)),
      spinY: Math.max(-1, Math.min(1, Number(body.spinY) || 0)),
      cuePos: body.cuePos,
      updatedAt: now,
    };
    room.players[role]!.lastSeenAt = now;
    await redis.set(key, JSON.stringify(room), { ex: ROOM_TTL_SEC });
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
}
