import { createInitialRack } from "../../src/shared/poolPhysics.js";
import { createInitialRules } from "../../src/shared/rules.js";
import {
  ROOM_TTL_SEC,
  TURN_DURATION_MS,
  generateRoomCode,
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
    const body = (await request.json().catch(() => ({}))) as { name?: string; gameType?: string };
    const gameType = body.gameType === "9" ? ("9" as const) : ("8" as const);
    const playerName = sanitizeName(body.name, "Host");
    const token = generateToken();
    const now = Date.now();
    const rackSeed = Math.floor(Math.random() * 2_000_000_000);

    for (let attempt = 0; attempt < 6; attempt++) {
      const code = generateRoomCode();
      const room: StoredRoom = {
        code,
        status: "waiting",
        shotSeq: 0,
        rackSeed,
        tokens: { p1: token, p2: null },
        players: {
          p1: { name: playerName, lastSeenAt: now },
          p2: null,
        },
        balls: createInitialRack(rackSeed, gameType),
        rules: createInitialRules("p1", gameType),
        aimPreview: null,
        lastShot: null,
        turnDeadlineAt: now + TURN_DURATION_MS,
        updatedAt: now,
      };

      const ok = await redis.set(roomKey(code), JSON.stringify(room), {
        nx: true,
        ex: ROOM_TTL_SEC,
      });
      if (ok === "OK") {
        return jsonResponse({ roomCode: code, role: "p1", token, room: toPublicRoom(room) }, 201);
      }
    }

    return jsonResponse({ error: "Gagal membuat kode room, coba lagi." }, 500);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Terjadi kesalahan server." }, 500);
  }
}
