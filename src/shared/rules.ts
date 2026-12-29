import { findSafeCueRespawn, respawnEightBall } from "./poolPhysics.js";
import type { Ball, BallGroup, MatchRulesState, PlayerId, ShotTelemetry } from "./types.js";

export function ballGroupOf(ballId: number): BallGroup | null {
  if (ballId >= 1 && ballId <= 7) return "solid";
  if (ballId >= 9 && ballId <= 15) return "stripe";
  return null;
}

export function otherPlayer(p: PlayerId): PlayerId {
  return p === "p1" ? "p2" : "p1";
}

export function createInitialRules(firstTurn: PlayerId = "p1"): MatchRulesState {
  return {
    phase: "BREAK",
    turn: firstTurn,
    groups: { p1: null, p2: null },
    ballInHand: true,
    kitchenOnly: true,
    winner: null,
    endReason: null,
    lastMessage: "Break shot! Tarik slider kiri atau atur posisi bola putih.",
  };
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

  const groups: Record<PlayerId, BallGroup | null> = { ...prev.groups };
  const pocketedIds = tel.pocketedIds.map((p) => p.ballId);
  const cueScratched = pocketedIds.includes(0);
  const eightPocketed = pocketedIds.includes(8);
  const objectPocketed = pocketedIds.filter((id) => id !== 0 && id !== 8);

  const shooterGroupBefore = groups[shooter];
  const ownRemainingBefore = shooterGroupBefore
    ? ballsBefore.filter((b) => !b.pocketed && ballGroupOf(b.id) === shooterGroupBefore).length
    : 7;

  let foulReason: string | null = null;
  if (tel.firstHitBallId === null) {
    foulReason = "Bola putih tidak menyentuh bola mana pun!";
  } else if (cueScratched) {
    foulReason = "Scratch! Bola putih masuk lubang.";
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

  if (!foulReason && objectPocketed.length === 0 && !eightPocketed && !tel.railHitAfterContact) {
    foulReason = "Tidak ada bola yang masuk atau menyentuh dinding!";
  }

  if (eightPocketed) {
    if (wasBreak) {
      if (cueScratched) {
        return {
          ...prev,
          phase: "GAME_OVER",
          winner: opp,
          endReason: "Bola 8 masuk bersamaan scratch saat break!",
          ballInHand: false,
          kitchenOnly: false,
          lastMessage: "Bola 8 + scratch saat break — kalah!",
        };
      }
      respawnEightBall(ballsAfter);
    } else {
      const eligible = shooterGroupBefore !== null && ownRemainingBefore === 0;
      if (!eligible || foulReason) {
        return {
          ...prev,
          phase: "GAME_OVER",
          winner: opp,
          endReason: !eligible ? "Bola 8 masuk terlalu cepat!" : `Foul saat memasukkan Bola 8 (${foulReason})`,
          ballInHand: false,
          kitchenOnly: false,
          lastMessage: "Game Over!",
        };
      }
      return {
        ...prev,
        phase: "GAME_OVER",
        winner: shooter,
        endReason: "Bola 8 masuk secara sah!",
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
  if (!wasBreak && !foulReason && shooterGroupBefore === null && objectPocketed.length > 0) {
    const firstGroup = ballGroupOf(objectPocketed[0])!;
    groups[shooter] = firstGroup;
    groups[opp] = firstGroup === "solid" ? "stripe" : "solid";
    message = `Grup ${firstGroup === "solid" ? "Solid (1-7)" : "Stripe (9-15)"} terkunci!`;
  }

  if (wasBreak && !foulReason && objectPocketed.length === 0 && tel.railCountOnBreak.length < 4) {
    return {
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
  const scoredOwn = wasBreak
    ? objectPocketed.length > 0
    : activeGroup === null
      ? objectPocketed.length > 0
      : objectPocketed.some((id) => ballGroupOf(id) === activeGroup);

  if (scoredOwn) {
    return {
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
