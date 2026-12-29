import {
  ROOM_TTL_SEC,
  TURN_DURATION_MS,
  generateToken,
  getRedis,
  jsonResponse,
  roomKey,
  sanitizeName,
} from "../_lib/redis.js";
import { toPublicRoom, type StoredRoom } from "../_lib/roomTypes.js";

export async function POST(request: Request): Promise<Response> {
  try {
    const redis = getRedis();
    const body = (await request.json().catch(() => ({}))) as {
      roomCode?: string;
      name?: string;
      token?: string;
    };
    const code = String(body.roomCode ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      return jsonResponse({ error: "Kode room harus 6 karakter." }, 400);
    }

    const key = roomKey(code);
    const raw = await redis.get<StoredRoom | string>(key);
    if (!raw) {
      return jsonResponse({ error: "Room tidak ditemukan atau sudah kedaluwarsa." }, 404);
    }

    const room: StoredRoom = typeof raw === "string" ? JSON.parse(raw) : raw;
    const now = Date.now();

    if (body.token && body.token === room.tokens.p1) {
      room.players.p1.lastSeenAt = now;
      await redis.set(key, JSON.stringify(room), { ex: ROOM_TTL_SEC });
      return jsonResponse({ roomCode: code, role: "p1", token: body.token, room: toPublicRoom(room) });
    }
    if (body.token && body.token === room.tokens.p2 && room.players.p2) {
      room.players.p2.lastSeenAt = now;
      await redis.set(key, JSON.stringify(room), { ex: ROOM_TTL_SEC });
      return jsonResponse({ roomCode: code, role: "p2", token: body.token, room: toPublicRoom(room) });
    }

    if (room.tokens.p2) {
      return jsonResponse({ error: "Room sudah penuh (2/2 pemain)." }, 409);
    }

    const guestToken = generateToken();
    room.tokens.p2 = guestToken;
    room.players.p2 = { name: sanitizeName(body.name, "Teman"), lastSeenAt: now };
    room.status = "playing";
    room.turnDeadlineAt = now + TURN_DURATION_MS;
    room.updatedAt = now;

    const joinLua = `
      local raw = redis.call("GET", KEYS[1])
      if not raw then return 0 end
      local cur = cjson.decode(raw)
      if cur.tokens.p2 and cur.tokens.p2 ~= cjson.null then return 0 end
      redis.call("SET", KEYS[1], ARGV[1], "EX", tonumber(ARGV[2]))
      return 1
    `;
    const ok = await redis.eval(joinLua, [key], [JSON.stringify(room), String(ROOM_TTL_SEC)]);
    if (ok !== 1) {
      return jsonResponse({ error: "Room baru saja terisi pemain lain." }, 409);
    }

    return jsonResponse({ roomCode: code, role: "p2", token: guestToken, room: toPublicRoom(room) });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
}
