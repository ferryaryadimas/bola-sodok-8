import { chooseAiShot } from "./game/aiBot.js";
import { AudioEngine } from "./game/audioEngine.js";
import { InputController } from "./game/inputController.js";
import { FELT_THEMES, FRAME_THEMES, PoolRenderer } from "./game/renderer25d.js";
import { CUES, CUE_H, CUE_W, getCueById, getCueSprite } from "./game/cues.js";
import { ballThumb } from "./game/ballThumb.js";
import {
  buildInviteUrl,
  createRoom,
  fetchRoomState,
  joinRoom,
  loadRoomSession,
  requestRematch,
  saveRoomSession,
  sendAimPreview,
  sendOnlineShot,
  type RoomSession,
} from "./net/roomClient.js";
import {
  TABLE,
  allBallsStopped,
  applyCueStrike,
  cloneBalls,
  createEmptyTelemetry,
  createInitialRack,
  createTableGeometry,
  stepPhysicsFrame,
} from "./shared/poolPhysics.js";
import { createInitialRules, evaluateShotRules } from "./shared/rules.js";
import type {
  AiDifficulty,
  Ball,
  CueShotInput,
  GameMode,
  GameType,
  MatchRulesState,
  PlayerId,
  PublicRoomState,
  ShotTelemetry,
  Vec2,
} from "./shared/types.js";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>("pool-canvas");
const tableStage = $("table-stage");
const lobbyOverlay = $("lobby-overlay");
const bihandPop = $("bihand-pop");
const feltRowEl = $("feltRow");
const tableRowEl = $("tableRow");
const cueStripEl = $("cueStrip");
const waitingOverlay = $("waiting-overlay");
const gameoverOverlay = $("gameover-overlay");
const toastEl = $("toast");

const p1Card = $("p1-card");
const p2Card = $("p2-card");
const p1NameEl = $("p1-name");
const p2NameEl = $("p2-name");
const p1BallsEl = $("p1-balls");
const p2BallsEl = $("p2-balls");
const modePill = $("mode-pill");
const roomCodePill = $("room-code-pill");
const timerPill = $("timer-pill");

const { rails, pockets } = createTableGeometry();
const renderer = new PoolRenderer(canvas);
const audio = new AudioEngine();

let mode: GameMode = "ai";
let aiDifficulty: AiDifficulty = "medium";
let p1Name = "Pemain 1";
let p2Name = "Pemain 2";

let gameType: GameType = "8";
let feltId = FELT_THEMES[0].id;
let frameId = FRAME_THEMES[0].id;
let selectedCueId = CUES[0].id;
let potLog: Array<{ ballId: number; by: PlayerId }> = [];
let lastShooter: PlayerId = "p1";
let pointerScreen: Vec2 | null = null;
try {
  const savedGame = localStorage.getItem("cuemaster-game");
  if (savedGame === "9" || savedGame === "8") gameType = savedGame;
  feltId = localStorage.getItem("cuemaster-felt") ?? feltId;
  frameId = localStorage.getItem("cuemaster-frame") ?? frameId;
  selectedCueId = localStorage.getItem("cuemaster-cue") ?? selectedCueId;
} catch {}
renderer.setTable(feltId, frameId);
renderer.setCue(selectedCueId);

let balls: Ball[] = createInitialRack(Date.now(), gameType);
let rules: MatchRulesState = createInitialRules("p1", gameType);
let simulating = false;
let shotBallsBefore: Ball[] = [];
let activeTel: ShotTelemetry = createEmptyTelemetry();
let simElapsed = 0;
let cueTrail: Vec2[] = [];
let cueDragValid = true;
let aiPendingTimer: number | null = null;
let aiStrikeTimer: number | null = null;
let toastTimer: number | null = null;

// Online state
let session: RoomSession | null = null;
let onlineShotSeq = 0;
let pollTimer: number | null = null;
let serverTimeOffset = 0;
let turnDeadlineAt = 0;
let pendingOnlineFinalBalls: Ball[] | null = null;
let pendingOnlineRules: MatchRulesState | null = null;
let sendingShot = false;
let lastAimSentAt = 0;
let opponentAimTarget: { dir: Vec2; pull: number } | null = null;
let opponentAimSmooth: { dir: Vec2; pull: number } = { dir: { x: 1, y: 0 }, pull: 0 };

function clearAiTimers(): void {
  if (aiPendingTimer !== null) {
    window.clearTimeout(aiPendingTimer);
    aiPendingTimer = null;
  }
  if (aiStrikeTimer !== null) {
    window.clearTimeout(aiStrikeTimer);
    aiStrikeTimer = null;
  }
}

function showToast(msg: string): void {
  if (!msg) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function canLocalPlayerInteract(): boolean {
  if (simulating || sendingShot || rules.phase === "GAME_OVER") return false;
  if (lobbyOverlay.classList.contains("open") || waitingOverlay.classList.contains("open")) return false;
  if (mode === "local") return true;
  if (mode === "ai") return rules.turn === "p1";
  if (mode === "online") return session !== null && rules.turn === session.role;
  return false;
}

const input = new InputController(
  canvas,
  renderer,
  $("power-track"),
  $("power-fill"),
  $("power-knob"),
  $("power-label"),
  $("spin-pad"),
  $("spin-dot"),
  $("spin-btn-dot"),
  {
    canInteract: canLocalPlayerInteract,
    getBalls: () => balls,
    isBallInHand: () => rules.ballInHand,
    isKitchenOnly: () => rules.kitchenOnly,
    onUnlockAudio: () => audio.unlock(),
    onPlaceCommitted: () => audio.playBallPlace(),
    onCueMoved: (pos, valid) => {
      cueDragValid = valid;
      if (mode === "online" && session) throttledSendAim(pos);
    },
    onAimChange: () => {
      if (mode === "online" && session) throttledSendAim();
    },
    onSpinChange: () => {
      if (mode === "online" && session) throttledSendAim();
    },
    onShoot: (power) => void handleShootRequest(power),
  }
);

function throttledSendAim(cuePos?: Vec2): void {
  if (!session || rules.turn !== session.role) return;
  const now = performance.now();
  if (now - lastAimSentAt < 380) return;
  lastAimSentAt = now;
  void sendAimPreview(session, input.getAimDir(), input.getPull(), input.getSpin(), cuePos);
}

function startShotPlayback(shotInput: CueShotInput, startBalls?: Ball[]): void {
  if (startBalls) balls = cloneBalls(startBalls);
  shotBallsBefore = cloneBalls(balls);
  activeTel = createEmptyTelemetry();
  simElapsed = 0;
  cueTrail = [];
  simulating = true;
  lastShooter = rules.turn;

  const cue = balls.find((b) => b.id === 0)!;
  applyCueStrike(cue, shotInput);
  if (rules.phase === "BREAK") audio.playBreakShot();
  else audio.playCueStrike(shotInput.power);
  updateHud();
}

async function handleShootRequest(power: number): Promise<void> {
  const dir = input.getAimDir();
  const spin = input.getSpin();
  const shotInput: CueShotInput = {
    dirX: dir.x,
    dirY: dir.y,
    power,
    spinX: spin.x,
    spinY: spin.y,
    maxSpeed: TABLE.DEFAULT_MAX_SPEED,
    maxSpinRatio: TABLE.DEFAULT_MAX_SPIN_RATIO,
  };

  if (mode === "online" && session) {
    sendingShot = true;
    const cue = balls.find((b) => b.id === 0);
    try {
      const updated = await sendOnlineShot(
        session,
        onlineShotSeq + 1,
        dir,
        power,
        spin,
        rules.ballInHand && cue ? cue.pos : undefined
      );
      onlineShotSeq = updated.shotSeq;
      turnDeadlineAt = updated.turnDeadlineAt;
      if (updated.lastShot) {
        pendingOnlineFinalBalls = updated.lastShot.finalBalls;
        pendingOnlineRules = updated.lastShot.nextState;
        startShotPlayback(updated.lastShot.input, updated.lastShot.startBalls);
      }
      input.resetSpin();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Tembakan gagal dikirim.");
    } finally {
      sendingShot = false;
    }
    return;
  }

  startShotPlayback(shotInput);
  input.resetSpin();
}

function finishLocalOrOnlineShot(): void {
  simulating = false;
  if (mode === "online" && pendingOnlineFinalBalls && pendingOnlineRules) {
    balls = cloneBalls(pendingOnlineFinalBalls);
    rules = pendingOnlineRules;
    pendingOnlineFinalBalls = null;
    pendingOnlineRules = null;
  } else {
    rules = evaluateShotRules(rules, shotBallsBefore, balls, activeTel);
  }

  if (rules.lastMessage.startsWith("Foul")) audio.playFoul();
  else if (rules.turn !== lastShooter) audio.playTurnChime();
  const finalPocketed = new Set(balls.filter((b) => b.pocketed).map((b) => b.id));
  for (const p of activeTel.pocketedIds) {
    if (finalPocketed.has(p.ballId)) potLog.push({ ballId: p.ballId, by: lastShooter });
  }
  showToast(rules.lastMessage);
  updateHud();

  if (rules.phase === "GAME_OVER") {
    audio.playWin();
    openGameOver();
    return;
  }

  if (mode === "ai" && rules.turn === "p2") {
    scheduleAiTurn();
  }
}

function scheduleAiTurn(): void {
  clearAiTimers();
  aiPendingTimer = window.setTimeout(() => {
    if (
      mode !== "ai" ||
      rules.turn !== "p2" ||
      simulating ||
      rules.phase === "GAME_OVER" ||
      lobbyOverlay.classList.contains("open")
    ) {
      return;
    }
    const aiShot = chooseAiShot(balls, pockets, rules.groups.p2, aiDifficulty, rules.phase === "BREAK", rules.gameType ?? "8");
    input.setAimDir({ x: aiShot.dirX, y: aiShot.dirY });
    aiStrikeTimer = window.setTimeout(() => {
      if (mode === "ai" && rules.turn === "p2" && !simulating && !lobbyOverlay.classList.contains("open")) {
        startShotPlayback(aiShot);
      }
    }, 550);
  }, 450);
}

function applyRoomSnapshot(room: PublicRoomState, serverTime: number): void {
  serverTimeOffset = serverTime - Date.now();
  p1Name = room.players.p1.name;
  p2Name = room.players.p2?.name ?? "Menunggu...";
  turnDeadlineAt = room.turnDeadlineAt;
  roomCodePill.textContent = room.code;

  if (room.status === "waiting") {
    waitingOverlay.classList.add("open");
    $("waiting-code").textContent = room.code;
    return;
  }

  const wasWaiting = waitingOverlay.classList.contains("open");
  waitingOverlay.classList.remove("open");
  if (wasWaiting) {
    handleResize();
    showToast(`${p2Name} bergabung! Giliran Break.`);
  }

  // Rematch atau pergantian giliran karena timeout (tanpa shot baru)
  if (room.shotSeq > onlineShotSeq && (!room.lastShot || room.lastShot.shotSeq !== room.shotSeq)) {
    onlineShotSeq = room.shotSeq;
    balls = cloneBalls(room.balls);
    rules = room.rules;
    simulating = false;
    pendingOnlineFinalBalls = null;
    pendingOnlineRules = null;
    opponentAimTarget = null;
    if (!room.lastShot) {
      cueTrail = [];
      input.resetSpin();
      input.setAimDir({ x: 1, y: 0 });
      gameoverOverlay.classList.remove("open");
      showToast("Rematch dimulai!");
    } else {
      showToast(rules.lastMessage);
    }
    updateHud();
    return;
  }

  // Ada tembakan baru dari lawan
  if (
    room.shotSeq > onlineShotSeq &&
    room.lastShot &&
    room.lastShot.shotSeq === room.shotSeq &&
    !simulating
  ) {
    onlineShotSeq = room.shotSeq;
    pendingOnlineFinalBalls = room.lastShot.finalBalls;
    pendingOnlineRules = room.lastShot.nextState;
    startShotPlayback(room.lastShot.input, room.lastShot.startBalls);
    opponentAimTarget = null;
    return;
  }

  // Update preview stik lawan saat membidik
  if (!simulating && session && room.rules.turn !== session.role) {
    rules = room.rules;
    if (room.aimPreview) {
      opponentAimTarget = {
        dir: { x: room.aimPreview.dirX, y: room.aimPreview.dirY },
        pull: room.aimPreview.pull,
      };
      if (rules.ballInHand && room.aimPreview.cuePos) {
        const cue = balls.find((b) => b.id === 0);
        if (cue) cue.pos = room.aimPreview.cuePos;
      }
    }
    if (room.rules.phase === "GAME_OVER" || room.status === "finished") {
      balls = cloneBalls(room.balls);
      openGameOver();
    }
  }

  updateHud();
}

function stopPolling(): void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

function startPolling(): void {
  stopPolling();
  pollTimer = window.setInterval(async () => {
    if (mode !== "online" || !session || document.hidden || simulating) return;
    try {
      const { room, serverTime } = await fetchRoomState(session);
      applyRoomSnapshot(room, serverTime);
    } catch {}
  }, 700);
}

function renderTray(container: HTMLElement, player: PlayerId): void {
  container.innerHTML = "";
  const ids = potLog
    .filter((e) => e.by === player)
    .map((e) => e.ballId)
    .sort((a, b) => (a === 8 || a === 9 ? 99 : a) - (b === 8 || b === 9 ? 99 : b));
  for (const id of ids) {
    const img = document.createElement("img");
    img.className = "ball-thumb";
    img.src = ballThumb(id);
    img.alt = `Bola ${id}`;
    container.appendChild(img);
  }
}

function syncBihandPop(): void {
  const show =
    rules.ballInHand &&
    rules.phase !== "GAME_OVER" &&
    !simulating &&
    !lobbyOverlay.classList.contains("open") &&
    !waitingOverlay.classList.contains("open");
  bihandPop.hidden = !show;
  const sub = document.getElementById("bihand-sub");
  if (sub) {
    sub.textContent = rules.kitchenOnly
      ? "Seret bola putih ke area kitchen (belakang garis)"
      : "Seret bola putih ke posisi mana pun di meja";
  }
  canvas.classList.toggle("glove-cursor", show && canLocalPlayerInteract());
}

function updateHud(): void {
  p1NameEl.textContent = p1Name;
  p2NameEl.textContent = p2Name;
  p1Card.classList.toggle("active", rules.turn === "p1" && rules.phase !== "GAME_OVER");
  p2Card.classList.toggle("active", rules.turn === "p2" && rules.phase !== "GAME_OVER");
  renderTray(p1BallsEl, "p1");
  renderTray(p2BallsEl, "p2");

  const gt = (rules.gameType ?? gameType) === "9" ? "9 BALL" : "8 BALL";
  modePill.textContent =
    gt +
    " · " +
    (mode === "online" ? "ONLINE 1V1" : mode === "ai" ? `VS AI (${aiDifficulty.toUpperCase()})` : "2 PEMAIN");
  roomCodePill.style.display = mode === "online" && session ? "inline-block" : "none";
  timerPill.style.display = mode === "online" && rules.phase !== "GAME_OVER" ? "inline-block" : "none";
  syncBihandPop();
}

function openGameOver(): void {
  const winnerName = rules.winner === "p1" ? p1Name : p2Name;
  $("gameover-title").textContent = `${winnerName} Menang!`;
  $("gameover-reason").textContent = rules.endReason || "";
  gameoverOverlay.classList.add("open");
}

function startOfflineMatch(nextMode: "local" | "ai"): void {
  clearAiTimers();
  stopPolling();
  session = null;
  mode = nextMode;
  p1Name = ($<HTMLInputElement>("player-name-input").value.trim() || "Pemain 1").slice(0, 16);
  p2Name = nextMode === "ai" ? `AI ${aiDifficulty}` : "Pemain 2";
  balls = createInitialRack(Date.now(), gameType);
  rules = createInitialRules("p1", gameType);
  potLog = [];
  simulating = false;
  cueTrail = [];
  input.resetSpin();
  input.setAimDir({ x: 1, y: 0 });
  lobbyOverlay.classList.remove("open");
  waitingOverlay.classList.remove("open");
  gameoverOverlay.classList.remove("open");
  handleResize();
  updateHud();
  showToast(rules.lastMessage);
  try {
    (screen.orientation as { lock?: (o: string) => Promise<void> }).lock?.("landscape")?.catch(() => {});
  } catch {}
}

let lastTime = performance.now();
let accumulator = 0;
const FIXED_DT = 1 / 120;

function gameLoop(now: number): void {
  const frameDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (simulating) {
    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      stepPhysicsFrame(balls, rails, pockets, FIXED_DT, activeTel, {
        onBallHit: (spd) => audio.playBallHit(spd),
        onRailHit: (spd) => audio.playRailHit(spd),
        onPocket: (ballId, pocketId) => {
          audio.playPocket();
          const pk = pockets.find((p) => p.id === pocketId);
          if (pk) renderer.spawnPocketFx(pk.pos, ballId);
        },
      });
      renderer.advanceBallVisuals(balls, FIXED_DT);
      accumulator -= FIXED_DT;
      simElapsed += FIXED_DT;
    }

    const cue = balls.find((b) => b.id === 0);
    if (cue && !cue.pocketed) {
      const last = cueTrail[cueTrail.length - 1];
      if (!last || Math.hypot(cue.pos.x - last.x, cue.pos.y - last.y) > 0.03) {
        cueTrail.push({ x: cue.pos.x, y: cue.pos.y });
        if (cueTrail.length > 75) cueTrail.shift();
      }
    }

    if (simElapsed >= TABLE.MAX_SHOT_TIME || allBallsStopped(balls)) {
      finishLocalOrOnlineShot();
    }
  }

  let renderDir = input.getAimDir();
  let renderPull = input.getPull();
  if (mode === "online" && session && rules.turn !== session.role && opponentAimTarget) {
    opponentAimSmooth.dir.x += (opponentAimTarget.dir.x - opponentAimSmooth.dir.x) * 0.22;
    opponentAimSmooth.dir.y += (opponentAimTarget.dir.y - opponentAimSmooth.dir.y) * 0.22;
    const len = Math.hypot(opponentAimSmooth.dir.x, opponentAimSmooth.dir.y) || 1;
    opponentAimSmooth.dir.x /= len;
    opponentAimSmooth.dir.y /= len;
    opponentAimSmooth.pull += (opponentAimTarget.pull - opponentAimSmooth.pull) * 0.22;
    renderDir = opponentAimSmooth.dir;
    renderPull = opponentAimSmooth.pull;
  }

  if (mode === "online" && rules.phase !== "GAME_OVER" && turnDeadlineAt > 0) {
    const remainSec = Math.max(0, Math.ceil((turnDeadlineAt - (Date.now() + serverTimeOffset)) / 1000));
    timerPill.textContent = `${remainSec}s`;
    timerPill.classList.toggle("low", remainSec <= 8);
  }

  renderer.render({
    balls,
    pockets,
    aimDir: renderDir,
    pullRatio: renderPull,
    spin: input.getSpin(),
    canShoot: canLocalPlayerInteract(),
    showGuideline: !simulating && rules.phase !== "GAME_OVER" && (mode !== "ai" || rules.turn === "p1"),
    isBallInHand: rules.ballInHand,
    kitchenOnly: rules.kitchenOnly,
    cueDragValid,
    cueTrail,
    rules,
    pointerScreen,
  });

  requestAnimationFrame(gameLoop);
}

function handleResize(): void {
  renderer.resize(tableStage.clientWidth, tableStage.clientHeight);
}
window.addEventListener("resize", handleResize);
if ("ResizeObserver" in window) {
  new ResizeObserver(handleResize).observe(tableStage);
}
handleResize();

$("btn-play-ai").addEventListener("click", () => {
  audio.unlock();
  aiDifficulty = ($<HTMLSelectElement>("ai-diff").value as AiDifficulty) || "medium";
  startOfflineMatch("ai");
});

$("btn-play-local").addEventListener("click", () => {
  audio.unlock();
  startOfflineMatch("local");
});

$("btn-create-room").addEventListener("click", async () => {
  audio.unlock();
  clearAiTimers();
  $("lobby-error").textContent = "";
  try {
    const name = $<HTMLInputElement>("player-name-input").value.trim() || "Host";
    const res = await createRoom(name, gameType);
    session = res.session;
    mode = "online";
    onlineShotSeq = res.room.shotSeq;
    balls = cloneBalls(res.room.balls);
    rules = res.room.rules;
    potLog = [];
    p1Name = res.room.players.p1.name;
    p2Name = "Menunggu...";
    turnDeadlineAt = res.room.turnDeadlineAt;
    roomCodePill.textContent = res.room.code;
    lobbyOverlay.classList.remove("open");
    waitingOverlay.classList.add("open");
    $("waiting-code").textContent = res.room.code;
    updateHud();
    startPolling();
  } catch (err) {
    $("lobby-error").textContent = err instanceof Error ? err.message : "Gagal membuat room.";
  }
});

$("btn-join-room").addEventListener("click", async () => {
  audio.unlock();
  clearAiTimers();
  $("lobby-error").textContent = "";
  const code = $<HTMLInputElement>("join-code-input").value.trim().toUpperCase();
  const name = $<HTMLInputElement>("player-name-input").value.trim() || "Teman";
  const prev = loadRoomSession();
  try {
    const res = await joinRoom(code, name, prev?.code === code ? prev.token : undefined);
    session = res.session;
    mode = "online";
    onlineShotSeq = res.room.shotSeq;
    balls = cloneBalls(res.room.balls);
    rules = res.room.rules;
    potLog = [];
    p1Name = res.room.players.p1.name;
    p2Name = res.room.players.p2?.name ?? "Teman";
    turnDeadlineAt = res.room.turnDeadlineAt;
    roomCodePill.textContent = res.room.code;
    lobbyOverlay.classList.remove("open");
    waitingOverlay.classList.toggle("open", res.room.status === "waiting");
    handleResize();
    updateHud();
    startPolling();
    showToast("Berhasil terhubung ke room!");
  } catch (err) {
    $("lobby-error").textContent = err instanceof Error ? err.message : "Gagal bergabung.";
  }
});

async function copyCode(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast(text);
  }
}

$("btn-copy-code").addEventListener("click", () => {
  if (session) void copyCode(session.code, `Kode ${session.code} disalin!`);
});
roomCodePill.addEventListener("click", () => {
  if (session) void copyCode(buildInviteUrl(session.code), "Link undangan disalin!");
});

$("btn-share-link").addEventListener("click", async () => {
  if (!session) return;
  const url = buildInviteUrl(session.code);
  if (navigator.share) {
    navigator.share({ title: "Main CueMaster 8-Ball!", text: `Masuk room biliar kode: ${session.code}`, url }).catch(() => {});
  } else {
    void copyCode(url, "Link undangan disalin!");
  }
});

$("btn-cancel-wait").addEventListener("click", () => {
  stopPolling();
  saveRoomSession(null);
  waitingOverlay.classList.remove("open");
  lobbyOverlay.classList.add("open");
});

$("menu-btn").addEventListener("click", () => {
  clearAiTimers();
  lobbyOverlay.classList.add("open");
});

$("btn-back-lobby").addEventListener("click", () => {
  clearAiTimers();
  stopPolling();
  gameoverOverlay.classList.remove("open");
  lobbyOverlay.classList.add("open");
});

$("btn-rematch").addEventListener("click", async () => {
  if (mode === "online" && session) {
    try {
      const room = await requestRematch(session);
      onlineShotSeq = room.shotSeq;
      balls = cloneBalls(room.balls);
      rules = room.rules;
      turnDeadlineAt = room.turnDeadlineAt;
      cueTrail = [];
      potLog = [];
      input.resetSpin();
      input.setAimDir({ x: 1, y: 0 });
      gameoverOverlay.classList.remove("open");
      updateHud();
      showToast("Rematch dimulai!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal rematch.");
    }
    return;
  }
  startOfflineMatch(mode === "ai" ? "ai" : "local");
});

$("mute-btn").addEventListener("click", () => {
  audio.muted = !audio.muted;
  $("mute-btn").textContent = audio.muted ? "🔇" : "🔊";
});

$("spin-btn").addEventListener("click", () => $("spin-popover").classList.toggle("open"));
$("spin-close-btn").addEventListener("click", () => $("spin-popover").classList.remove("open"));
$("spin-reset-btn").addEventListener("click", () => input.resetSpin());

const urlRoom = new URLSearchParams(window.location.search).get("room");
if (urlRoom) {
  $<HTMLInputElement>("join-code-input").value = urlRoom.toUpperCase().slice(0, 6);
  showToast(`Kode room ${urlRoom.toUpperCase()} siap digabung!`);
}

let deferredInstallPrompt: (Event & { prompt: () => Promise<void> }) | null = null;
const isStandalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

window.addEventListener("beforeinstallprompt", (ev) => {
  ev.preventDefault();
  deferredInstallPrompt = ev as Event & { prompt: () => Promise<void> };
  $("install-banner").classList.add("show");
});

$("btn-install-pwa").addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    await deferredInstallPrompt.prompt();
    deferredInstallPrompt = null;
    $("install-banner").classList.remove("show");
  }
});

if (isIos && !isStandalone) {
  $("install-text").textContent = "Di iPhone: tap tombol Share Safari lalu pilih 'Add to Home Screen'.";
  $("btn-install-pwa").style.display = "none";
  $("install-banner").classList.add("show");
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        sw?.addEventListener("statechange", () => {
          if (sw.state === "installed" && navigator.serviceWorker.controller) {
            $("update-banner").classList.add("show");
            $("btn-update-sw").onclick = () => {
              sw.postMessage({ type: "SKIP_WAITING" });
              window.location.reload();
            };
          }
        });
      });
    }).catch(() => {});
  });
}


/* ---------- pemilih karpet & meja & cue (beranda) ---------- */
function persist(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function buildSwatches(): void {
  const persistBoth = (felt: string, frame: string) => {
    renderer.setTable(felt, frame);
    for (const [i, el] of Array.from(feltRowEl.children).entries()) el.classList.toggle("active", FELT_THEMES[i].id === felt);
    for (const [i, el] of Array.from(tableRowEl.children).entries()) el.classList.toggle("active", FRAME_THEMES[i].id === frame);
  };
  FELT_THEMES.forEach((f) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch" + (f.id === feltId ? " active" : "");
    b.title = `Karpet ${f.name}`;
    b.setAttribute("aria-label", `Karpet ${f.name}`);
    b.innerHTML = `<span class="chip" style="background:radial-gradient(circle at 36% 30%, ${f.f[0]}, ${f.f[1]} 55%, ${f.f[2]})"></span><span>${f.short}</span>`;
    b.addEventListener("click", () => {
      audio.playUiClick();
      feltId = f.id;
      persist("cuemaster-felt", f.id);
      persistBoth(feltId, frameId);
    });
    feltRowEl.appendChild(b);
  });
  FRAME_THEMES.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch" + (t.id === frameId ? " active" : "");
    b.title = `Meja ${t.name}`;
    b.setAttribute("aria-label", `Meja ${t.name}`);
    b.innerHTML = `<span class="chip" style="background:linear-gradient(150deg, ${t.hi} 0%, ${t.mid} 45%, ${t.lo} 100%);box-shadow:inset 0 0 0 3px ${t.edge}, inset 0 2px 3px #ffffff2e, 0 2px 5px #0008"></span><span>${t.short}</span>`;
    b.addEventListener("click", () => {
      audio.playUiClick();
      frameId = t.id;
      persist("cuemaster-frame", t.id);
      persistBoth(feltId, frameId);
    });
    tableRowEl.appendChild(b);
  });
}

function buildCueStrip(): void {
  for (const q of CUES) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cue-item" + (q.id === selectedCueId ? " active" : "");
    b.dataset.id = q.id;
    b.title = q.name;
    b.setAttribute("role", "option");
    const cv = document.createElement("canvas");
    cv.width = CUE_W;
    cv.height = CUE_H;
    cv.setAttribute("aria-hidden", "true");
    const s = cv.getContext("2d");
    if (s) s.drawImage(getCueSprite(q), 0, 0);
    const nm = document.createElement("b");
    nm.textContent = q.name;
    const cl = document.createElement("span");
    cl.textContent = q.coll;
    b.append(cv, nm, cl);
    b.addEventListener("click", () => {
      audio.playUiClick();
      selectedCueId = q.id;
      persist("cuemaster-cue", q.id);
      renderer.setCue(q.id);
      syncCueUI();
    });
    cueStripEl.appendChild(b);
  }
}

function syncCueUI(): void {
  for (const el of Array.from(cueStripEl.children) as HTMLElement[]) {
    el.classList.toggle("active", el.dataset.id === selectedCueId);
  }
}

function wireGameCards(): void {
  const cards = Array.from(document.querySelectorAll<HTMLButtonElement>(".gcard"));
  const sync = () => {
    for (const c of cards) c.classList.toggle("active", c.dataset.game === gameType);
  };
  for (const c of cards) {
    c.addEventListener("click", () => {
      audio.playUiClick();
      const g: GameType = c.dataset.game === "9" ? "9" : "8";
      if (g !== gameType) {
        gameType = g;
        potLog = [];
        persist("cuemaster-game", g);
      }
      sync();
    });
  }
  sync();
}

buildSwatches();
buildCueStrip();
wireGameCards();

/* ---------- posisi pointer untuk kursor tangan di ball-in-hand ---------- */
canvas.addEventListener("pointermove", (ev) => {
  const rect = canvas.getBoundingClientRect();
  pointerScreen = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
});
canvas.addEventListener("pointerleave", () => {
  pointerScreen = null;
});

/* ---------- SFX klik untuk tombol UI beranda ---------- */
for (const id of ["btn-play-ai", "btn-play-local", "btn-create-room", "btn-join-room", "btn-rematch", "btn-back-lobby", "btn-cancel-wait", "menu-btn", "spin-btn", "spin-close-btn", "spin-reset-btn"]) {
  document.getElementById(id)?.addEventListener("click", () => audio.playUiClick());
}

updateHud();
requestAnimationFrame(gameLoop);
