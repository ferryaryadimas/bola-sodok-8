import type { GameType, PlayerId, PublicRoomState, Vec2 } from "../shared/types.js";

export interface RoomSession {
  code: string;
  role: PlayerId;
  token: string;
}

const SESSION_KEY = "cuemaster_last_room_session";

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      res.status === 404
        ? "Endpoint API tidak ditemukan. Deploy ke Vercel atau jalankan 'vercel dev'."
        : `Respons server tidak valid (HTTP ${res.status}).`
    );
  }
}

export function saveRoomSession(s: RoomSession | null): void {
  try {
    if (!s) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {}
}

export function loadRoomSession(): RoomSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as RoomSession) : null;
  } catch {
    return null;
  }
}

export function buildInviteUrl(code: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("room", code.toUpperCase());
  return url.toString();
}

export async function createRoom(name: string, gameType: GameType = "8"): Promise<{ session: RoomSession; room: PublicRoomState }> {
  const res = await fetch("/api/room/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, gameType }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || "Gagal membuat room."));
  const session: RoomSession = {
    code: String(data.roomCode),
    role: data.role as PlayerId,
    token: String(data.token),
  };
  saveRoomSession(session);
  return { session, room: data.room as PublicRoomState };
}

export async function joinRoom(
  roomCode: string,
  name: string,
  existingToken?: string
): Promise<{ session: RoomSession; room: PublicRoomState }> {
  const res = await fetch("/api/room/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roomCode, name, token: existingToken }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || "Gagal bergabung ke room."));
  const session: RoomSession = {
    code: String(data.roomCode),
    role: data.role as PlayerId,
    token: String(data.token),
  };
  saveRoomSession(session);
  return { session, room: data.room as PublicRoomState };
}

export async function fetchRoomState(
  session: RoomSession
): Promise<{ room: PublicRoomState; serverTime: number }> {
  const res = await fetch(
    `/api/room/state?code=${encodeURIComponent(session.code)}&token=${encodeURIComponent(session.token)}`,
    { cache: "no-store" }
  );
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || "Gagal mengambil status room."));
  return { room: data.room as PublicRoomState, serverTime: Number(data.serverTime) };
}

export async function sendAimPreview(
  session: RoomSession,
  dir: Vec2,
  pull: number,
  spin: Vec2,
  cuePos?: Vec2
): Promise<void> {
  await fetch("/api/room/aim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      roomCode: session.code,
      token: session.token,
      dirX: dir.x,
      dirY: dir.y,
      pull,
      spinX: spin.x,
      spinY: spin.y,
      cuePos,
    }),
  }).catch(() => {});
}

export async function sendOnlineShot(
  session: RoomSession,
  shotSeq: number,
  dir: Vec2,
  power: number,
  spin: Vec2,
  cuePos?: Vec2
): Promise<PublicRoomState> {
  const res = await fetch("/api/room/shoot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      roomCode: session.code,
      token: session.token,
      shotSeq,
      dirX: dir.x,
      dirY: dir.y,
      power,
      spinX: spin.x,
      spinY: spin.y,
      cuePos,
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || "Tembakan ditolak server."));
  return data.room as PublicRoomState;
}

export async function requestRematch(session: RoomSession): Promise<PublicRoomState> {
  const res = await fetch("/api/room/rematch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roomCode: session.code, token: session.token }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || "Gagal memulai rematch."));
  return data.room as PublicRoomState;
}
