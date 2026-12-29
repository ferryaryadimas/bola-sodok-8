import type { PublicRoomState } from "../../src/shared/types.js";

export interface StoredRoom extends PublicRoomState {
  tokens: {
    p1: string;
    p2: string | null;
  };
}

export function toPublicRoom(room: StoredRoom): PublicRoomState {
  const { tokens: _secret, ...pub } = room;
  return pub;
}
