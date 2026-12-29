import { findSafeCueRespawn, respawnBall } from "./poolPhysics.js";
import type { Ball, BallGroup, GameType, MatchRulesState, PlayerId, ShotTelemetry } from "./types.js";

export function ballGroupOf(ballId: number): BallGroup | null {
  if (ballId >= 1 && ballId <= 7) return "solid";
  if (ballId >= 9 && ballId <= 15) return "stripe";
  return null;
}

export function otherPlayer(p: PlayerId): PlayerId {
  return p === "p1" ? "p2" : "p1";
}

export function createInitialRules(firstTurn: PlayerId = "p1", gameType: GameType = "8"): MatchRulesState {
  return {
    gameType,
    phase: "BREAK",
    turn: firstTurn,
    groups: { p1: null, p2: null },
    ballInHand: true,
    kitchenOnly: true,
    winner: null,
    endReason: null,
    lastMessage:
      gameType === "9"
        ? "9 Ball! Break! Bola terendah harus disentuh duluan."
        : "Break shot! Tarik slider kiri atau atur posisi bola putih.",
  };
}

export function lowestBallId(balls: Ball[]): number | null {
  let lo: number | null = null;
  for (const b of balls) {
    if (b.pocketed || b.id < 1) continue;
    if (lo === null || b.id < lo) lo = b.id;
  }
  return lo;
}

/** Apakah menyentuh bola `ballId` legal sebagai kontak pertama? Dipakai renderer + AI. */
export function isLegalFirstHit(rules: MatchRulesState, balls: Ball[], ballId: number): boolean {
  if (rules.gameType === "9") {
    const lo = lowestBallId(balls);
    return lo === null || ballId === lo;
  }
  const g = rules.groups[rules.turn];
  if (!g) return rules.phase === "BREAK" ? true : ballId !== 8;
  const ownLeft = balls.some((b) => !b.pocketed && ballGroupOf(b.id) === g);
  return ownLeft ? ballGroupOf(ballId) === g : ballId === 8;
}

export function evaluateShotRules(
  prev: MatchRulesState,
  ballsBefore: Ball[],
  ballsAfter: Ball[],
  tel: ShotTelemetry
): MatchRulesState {
  const shooter = prev.turn;
  const opp = otherPlayer(shooter);
  const wasBreak = prev.phase === "BREAK";
  const gameType: GameType = prev.gameType ?? "8";
  const is9 = gameType === "9";
  const winId = is9 ? 9 : 8;

  const groups: Record<PlayerId, BallGroup | null> = { ...prev.groups };
  const pocketedIds = tel.pocketedIds.map((p) => p.ballId);
  const cueScratched = pocketedIds.includes(0);
  const winPocketed = pocketedIds.includes(winId);
  const objectPocketed = pocketedIds.filter((id) => id !== 0 && id !== winId);

  const shooterGroupBefore = groups[shooter];
  const ownRemainingBefore = shooterGroupBefore
    ? ballsBefore.filter((b) => !b.pocketed && ballGroupOf(b.id) === shooterGroupBefore).length
    : 7;
  const lowestNine = is9 ? lowestBallId(ballsBefore) : null;

  let foulReason: string | null = null;
  if (tel.firstHitBallId === null) {
    foulReason = "Bola putih tidak menyentuh bola mana pun!";
  } else if (cueScratched) {
    foulReason = "Scratch! Bola putih masuk lubang.";
  } else if (is9) {
    if (lowestNine !== null && tel.firstHitBallId !== lowestNine) {
      foulReason = `Harus mengenai bola ${lowestNine} lebih dulu!`;
    }
  } else if (shooterGroupBefore !== null) {
    const firstGroup = ballGroupOf(tel.firstHitBallId);
    if (ownRemainingBefore > 0 && firstGroup !== shooterGroupBefore) {
      foulReason = "Bola pertama yang disentuh bukan grup milikmu!";
    } else if (ownRemainingBefore === 0 && tel.firstHitBallId !== 8) {
      foulReason = "Seharusnya mengenai Bola 8 lebih dulu!";
    }
  } else if (tel.firstHitBallId === 8 && !wasBreak) {
    foulReason = "Tidak boleh mengenai Bola 8 saat meja masih terbuka!";
  }

  if (!foulReason && objectPocketed.length === 0 && !winPocketed && !tel.railHitAfterContact) {
    foulReason = "Tidak ada bola yang masuk atau menyentuh dinding!";
  }

  if (winPocketed) {
    if (wasBreak) {
      if (cueScratched) {
        return {
          ...prev,
          gameType,
          phase: "GAME_OVER",
          winner: opp,
          endReason: `Bola ${winId} masuk bersamaan scratch saat break!`,
          ballInHand: false,
          kitchenOnly: false,
          lastMessage: `Bola ${winId} + scratch saat break — kalah!`,
        };
      }
      respawnBall(ballsAfter, winId);
    } else {
      const eligible = is9 || (shooterGroupBefore !== null && ownRemainingBefore === 0);
      if (!eligible || foulReason) {
        return {
          ...prev,
          gameType,
          phase: "GAME_OVER",
          winner: opp,
          endReason: !eligible ? `Bola ${winId} masuk terlalu cepat!` : `Foul saat memasukkan Bola ${winId} (${foulReason})`,
          ballInHand: false,
          kitchenOnly: false,
          lastMessage: "Game Over!",
        };
      }
      return {
        ...prev,
        gameType,
        phase: "GAME_OVER",
        winner: shooter,
        endReason: `Bola ${winId} masuk secara sah!`,
        ballInHand: false,
        kitchenOnly: false,
        lastMessage: "Kemenangan bersih!",
      };
    }
  }

  if (cueScratched) {
    const cue = ballsAfter.find((b) => b.id === 0)!;
    cue.pos = findSafeCueRespawn(ballsAfter, wasBreak);
    cue.pocketed = false;
    cue.vel = { x: 0, y: 0 };
    cue.omega = { x: 0, y: 0, z: 0 };
  }

  let message = "";
  if (!is9 && !wasBreak && !foulReason && shooterGroupBefore === null && objectPocketed.length > 0) {
    const firstGroup = ballGroupOf(objectPocketed[0])!;
    groups[shooter] = firstGroup;
    groups[opp] = firstGroup === "solid" ? "stripe" : "solid";
    message = `Grup ${firstGroup === "solid" ? "Solid (1-7)" : "Stripe (9-15)"} terkunci!`;
  }

  if (wasBreak && !foulReason && objectPocketed.length === 0 && !winPocketed && tel.railCountOnBreak.length < 4) {
    return {
      gameType,
      phase: "PLAYING",
      turn: opp,
      groups,
      ballInHand: false,
      kitchenOnly: false,
      winner: null,
      endReason: null,
      lastMessage: "Break kurang kuat — giliran lawan.",
    };
  }

  if (foulReason) {
    return {
      gameType,
      phase: "PLAYING",
      turn: opp,
      groups,
      ballInHand: true,
      kitchenOnly: wasBreak,
      winner: null,
      endReason: null,
      lastMessage: `Foul! ${foulReason} Ball-in-Hand!`,
    };
  }

  const activeGroup = groups[shooter];
  const scoredOwn = is9
    ? objectPocketed.length > 0
    : wasBreak
      ? objectPocketed.length > 0
      : activeGroup === null
        ? objectPocketed.length > 0
        : objectPocketed.some((id) => ballGroupOf(id) === activeGroup);

  if (scoredOwn) {
    return {
      gameType,
      phase: "PLAYING",
      turn: shooter,
      groups,
      ballInHand: false,
      kitchenOnly: false,
      winner: null,
      endReason: null,
      lastMessage: message || "Masuk! Lanjutkan giliran.",
    };
  }

  return {
    gameType,
    phase: "PLAYING",
    turn: opp,
    groups,
    ballInHand: false,
    kitchenOnly: false,
    winner: null,
    endReason: null,
    lastMessage: "Giliran berpindah.",
  };
}
