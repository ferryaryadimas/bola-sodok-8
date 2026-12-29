import { Redis } from "@upstash/redis";

let cachedRedis: Redis | null = null;

export function getRedis(): Redis {
  if (cachedRedis) return cachedRedis;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error(
      "Upstash Redis belum terhubung. Buka tab Storage/Marketplace di Vercel, tambahkan Upstash for Redis (Free), lalu Redeploy."
    );
  }
  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

export const ROOM_TTL_SEC = 60 * 60 * 24;
export const TURN_DURATION_MS = 35_000;

export function roomKey(code: string): string {
  return `cuemaster:room:${code.toUpperCase()}`;
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function generateToken(): string {
  return crypto.randomUUID();
}

export function sanitizeName(raw: unknown, fallback: string): string {
  const clean = String(raw ?? "").trim().replace(/[^\w\s-]/g, "").slice(0, 16);
  return clean || fallback;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export const CAS_SET_ROOM_LUA = `
local raw = redis.call("GET", KEYS[1])
if not raw then return 0 end
local cur = cjson.decode(raw)
if tostring(cur.shotSeq) ~= ARGV[1] then return 0 end
redis.call("SET", KEYS[1], ARGV[2], "EX", tonumber(ARGV[3]))
return 1
`;
