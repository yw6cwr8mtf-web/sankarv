import 'dotenv/config';
import express from 'express';
import { createServer as createHttpServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import type {
  AccusationSubmission,
  AiGenerationFailure,
  CaseEngine,
  CaseSecret,
  CaseTheme,
  ChatMessage,
  ClientEvent,
  GameDifficulty,
  GamePhase,
  InterrogationLogEntry,
  PlayerInfo,
  ResolutionSummary,
  RoomPublicState,
  ServerEvent,
} from './src/shared/types';
import {
  DIFFICULTY_CONFIG,
  MAX_PLAYERS,
  MAX_ROUNDS,
  areAllActivePlayersAccused,
  areAllActivePlayersReady,
  assignDetectiveRole,
  buildResolutionSummary,
  canInspectClue,
  canStartGame,
  emptyCaseStats,
  generateRoomCode,
  getNextRoundTransition,
  investigationPoints,
  normalizeRoomCode,
  projectCaseForPlayer,
  resolveSettingKey,
  sanitizeChatText,
  sanitizePlayerName,
  validateAccusationValues,
  validateRoomJoin,
  type CaseStats,
} from './src/game/rules';
import {
  AiCaseGenerationError,
  generateDynamicCase,
  generateSuspectReply,
} from './server/caseGenerator';
import { summarizeCaseHistory, type CaseHistoryEntry } from './server/proceduralEngine';
import { validateClientEvent } from './server/validation';
import { BOT_NAMES, decideBotAction, type BotView } from './server/bots';

const PORT = Number(process.env.PORT || 3000);
const MAX_PAYLOAD_BYTES = 64 * 1024;
const CHAT_CAP = 200;
const INTERROGATION_CAP = 120;
const ROOM_IDLE_MS = 30 * 60 * 1000;
const PHASE_OVERRIDE_MS = Number(process.env.SANKARV_PHASE_MS || 0) || 0;
const BOT_DELAY_MS = Number(process.env.SANKARV_BOT_DELAY_MS || 0) || 0;

interface RoomPlayer extends PlayerInfo {
  ws: WebSocket | null;
  reconnectToken: string;
}

interface ClueRuntime {
  discoveredById: string | null;
  discoveredByName: string | null;
  shared: boolean;
  viewedBy: string[];
}

interface BotMemory {
  interrogatedThisRound: Set<string>;
  chattedThisRound: boolean;
  stepsThisPhase: number;
}

interface RoomState {
  code: string;
  theme: CaseTheme;
  caseEngine: CaseEngine;
  difficulty: GameDifficulty;
  botsEnabled: boolean;
  phase: GamePhase;
  round: number;
  players: RoomPlayer[];
  caseData: CaseSecret | null;
  clueStates: Map<string, ClueRuntime>;
  interrogations: InterrogationLogEntry[];
  chat: ChatMessage[];
  accusations: Map<string, AccusationSubmission>;
  stats: Map<string, CaseStats>;
  shareRefundUsed: Set<string>;
  resolution: ResolutionSummary | null;
  isGenerating: boolean;
  error: string | null;
  notice: string | null;
  aiFailure: AiGenerationFailure | null;
  phaseEndsAt: number | null;
  phaseDurationMs: number;
  phaseTimer: NodeJS.Timeout | null;
  botGeneration: number;
  botMemory: Map<string, BotMemory>;
  previousSignatures: Set<string>;
  /** Recent cases in this room, used to guarantee every story is fresh. */
  caseHistory: CaseHistoryEntry[];
  lastActivityAt: number;
}

const rooms = new Map<string, RoomState>();

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function makeReconnectToken(): string {
  return randomBytes(32).toString('hex');
}

function tokenMatches(expected: string, provided: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

function makeUniqueRoomCode(): string {
  for (let i = 0; i < 50; i++) {
    const code = generateRoomCode();
    if (!rooms.has(code)) return code;
  }
  return generateRoomCode();
}

function publicPlayer(player: RoomPlayer): PlayerInfo {
  const { ws: _ws, reconnectToken: _token, ...info } = player;
  return info;
}

function connectedHumans(room: RoomState): RoomPlayer[] {
  return room.players.filter((p) => !p.isBot && p.connected);
}

function projectState(room: RoomState, viewerId: string): RoomPublicState {
  const viewer = room.players.find((p) => p.id === viewerId);
  return {
    code: room.code,
    theme: room.theme,
    caseEngine: room.caseEngine,
    difficulty: room.difficulty,
    botsEnabled: room.botsEnabled,
    phase: room.phase,
    round: room.round,
    maxRounds: MAX_ROUNDS,
    players: room.players.map(publicPlayer),
    caseData: room.caseData
      ? projectCaseForPlayer(room.caseData, room.clueStates, viewerId, room.round, viewer?.role)
      : null,
    interrogations: room.interrogations.filter((e) => e.shared || e.playerId === viewerId),
    chat: room.chat.slice(-80),
    resolution: room.resolution,
    isGenerating: room.isGenerating,
    error: room.error,
    notice: room.notice,
    aiFailure: room.aiFailure,
    phaseEndsAt: room.phaseEndsAt,
    phaseDurationMs: room.phaseDurationMs,
  };
}

function send(ws: WebSocket | null, event: ServerEvent): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function sendError(ws: WebSocket | null, message: string): void {
  send(ws, { type: 'error', message });
}

function broadcast(room: RoomState): void {
  for (const player of room.players) {
    if (!player.isBot && player.connected) {
      send(player.ws, { type: 'room:state', state: projectState(room, player.id) });
    }
  }
}

function pushChat(room: RoomState, message: ChatMessage): void {
  room.chat.push(message);
  if (room.chat.length > CHAT_CAP) {
    room.chat.splice(0, room.chat.length - CHAT_CAP);
  }
}

function systemChat(room: RoomState, text: string): void {
  pushChat(room, {
    id: randomUUID(),
    playerId: 'system',
    playerName: 'النظام',
    text,
    type: 'system',
    timestamp: Date.now(),
  });
}

function statsFor(room: RoomState, playerId: string): CaseStats {
  let stats = room.stats.get(playerId);
  if (!stats) {
    stats = emptyCaseStats();
    room.stats.set(playerId, stats);
  }
  return stats;
}

function refreshCaseScore(room: RoomState, player: RoomPlayer): void {
  const breakdown = investigationPoints(statsFor(room, player.id));
  player.caseScore = breakdown.discovery + breakdown.sharing + breakdown.interrogation;
}

// ---------------------------------------------------------------------------
// Rate limiting
// ---------------------------------------------------------------------------

class RateWindow {
  private hits: number[] = [];
  allow(limit: number, windowMs: number): boolean {
    const now = Date.now();
    this.hits = this.hits.filter((t) => now - t < windowMs);
    if (this.hits.length >= limit) return false;
    this.hits.push(now);
    return true;
  }
}

interface ConnectionMeta {
  ip: string;
  events: RateWindow;
  chat: RateWindow;
  roomOps: RateWindow;
}

const ipRoomOps = new Map<string, RateWindow>();
const ipApiHits = new Map<string, RateWindow>();

function ipWindow(map: Map<string, RateWindow>, ip: string): RateWindow {
  let window = map.get(ip);
  if (!window) {
    window = new RateWindow();
    map.set(ip, window);
  }
  return window;
}

// ---------------------------------------------------------------------------
// Phase timers and flow
// ---------------------------------------------------------------------------

function phaseDurationFor(room: RoomState, phase: GamePhase): number {
  if (PHASE_OVERRIDE_MS > 0) return PHASE_OVERRIDE_MS;
  const config = DIFFICULTY_CONFIG[room.difficulty];
  if (phase === 'BRIEFING') return config.briefingMs;
  if (phase === 'INVESTIGATION') return config.roundMs;
  if (phase === 'ACCUSATION') return config.accusationMs;
  return 0;
}

function clearPhaseTimer(room: RoomState): void {
  if (room.phaseTimer) {
    clearTimeout(room.phaseTimer);
    room.phaseTimer = null;
  }
  room.phaseEndsAt = null;
  room.phaseDurationMs = 0;
}

function startPhaseTimer(room: RoomState): void {
  clearPhaseTimer(room);
  const duration = phaseDurationFor(room, room.phase);
  if (duration <= 0) return;
  room.phaseDurationMs = duration;
  room.phaseEndsAt = Date.now() + duration;
  room.phaseTimer = setTimeout(() => {
    room.phaseTimer = null;
    room.phaseEndsAt = null;
    if (connectedHumans(room).length === 0) return; // abandoned room: prune later
    systemChat(room, 'انتهى وقت المرحلة، وانتقل التحقيق تلقائيًا إلى الخطوة التالية.');
    advancePhase(room);
  }, duration);
}

function resetRoundState(room: RoomState): void {
  const config = DIFFICULTY_CONFIG[room.difficulty];
  room.shareRefundUsed.clear();
  for (const player of room.players) {
    player.actionPoints = config.actionPoints;
    player.ready = false;
    if (player.role !== 'lead') player.rolePerkUsed = false;
  }
  for (const memory of room.botMemory.values()) {
    memory.interrogatedThisRound.clear();
    memory.chattedThisRound = false;
    memory.stepsThisPhase = 0;
  }
}

function maybeAdvance(room: RoomState): void {
  if (room.phase === 'BRIEFING' && areAllActivePlayersReady(room.players)) {
    advancePhase(room);
  } else if (room.phase === 'INVESTIGATION' && areAllActivePlayersReady(room.players)) {
    advancePhase(room);
  } else if (room.phase === 'ACCUSATION' && areAllActivePlayersAccused(room.players)) {
    resolveCase(room);
  }
}

function advancePhase(room: RoomState): void {
  if (room.phase === 'BRIEFING') {
    room.phase = 'INVESTIGATION';
    room.round = 1;
    resetRoundState(room);
    systemChat(room, 'بدأت مرحلة التحقيق: افحصوا الأدلة وشاركوها واستجوبوا المشتبه بهم.');
    startPhaseTimer(room);
    broadcast(room);
    scheduleBots(room);
    return;
  }
  if (room.phase === 'INVESTIGATION') {
    const transition = getNextRoundTransition(room.round, MAX_ROUNDS);
    if (transition.nextPhase === 'INVESTIGATION') {
      room.round = transition.nextRound;
      resetRoundState(room);
      systemChat(room, `بدأت الجولة ${room.round} من التحقيق، وظهرت أدلة جديدة.`);
      startPhaseTimer(room);
      broadcast(room);
      scheduleBots(room);
    } else {
      room.phase = 'ACCUSATION';
      for (const player of room.players) player.ready = false;
      for (const memory of room.botMemory.values()) memory.stepsThisPhase = 0;
      systemChat(room, 'انتهت جولات التحقيق. حان وقت الاتهام النهائي: القاتل والأداة والدافع.');
      startPhaseTimer(room);
      broadcast(room);
      scheduleBots(room);
    }
    return;
  }
  if (room.phase === 'ACCUSATION') {
    resolveCase(room);
  }
}

function resolveCase(room: RoomState): void {
  if (!room.caseData || room.phase !== 'ACCUSATION') return;
  clearPhaseTimer(room);
  const submissions: AccusationSubmission[] = room.players.map((player) => {
    const existing = room.accusations.get(player.id);
    return (
      existing ?? { playerId: player.id, culpritId: '', weapon: '', motive: '' }
    );
  });
  const summary = buildResolutionSummary(
    room.caseData,
    submissions,
    room.players.map(publicPlayer),
    room.stats,
    phaseDurationFor(room, 'ACCUSATION')
  );
  for (const result of summary.playerResults) {
    const player = room.players.find((p) => p.id === result.playerId);
    if (player) {
      player.caseScore = result.score;
      player.totalScore = result.totalScore;
    }
  }
  room.resolution = summary;
  room.phase = 'RESOLUTION';
  systemChat(
    room,
    summary.teamVictory
      ? `انكشفت الحقيقة: ${summary.culpritName} هو القاتل. أحسنتم يا فريق التحقيق!`
      : `انكشفت الحقيقة: ${summary.culpritName} هو القاتل، لكن الفريق لم يصبه هذه المرة.`
  );
  broadcast(room);
}

// ---------------------------------------------------------------------------
// Case lifecycle
// ---------------------------------------------------------------------------

function assignRoles(room: RoomState): void {
  room.players.forEach((player, index) => {
    const { role, roleTitle } = assignDetectiveRole(index);
    player.role = role;
    player.roleTitle = roleTitle;
  });
}

const FAST_SEARCH_APPROVED_NOTICE =
  'وافق المضيف على المتابعة بالبحث السريع، فبدأت القضية بالمحرك الإجرائي السريع.';

/**
 * Generates a case and enters BRIEFING. When AI creative generation fails,
 * the room instead enters the pending host-decision state (room.aiFailure):
 * the game does not start, the engine stays 'ai', and no phase timer runs
 * until the host retries or explicitly approves fast search.
 */
async function startOrRestartCase(
  room: RoomState,
  source: 'start' | 'rematch',
  options: { approvedFastSearch?: boolean } = {}
): Promise<void> {
  if (room.isGenerating) return; // never run concurrent generations
  const attemptsSoFar = room.aiFailure?.attempts ?? 0;
  room.isGenerating = true;
  room.error = null;
  room.notice = null;
  broadcast(room);
  try {
    const settingKey = resolveSettingKey(room.theme);
    const { caseData } = await generateDynamicCase(
      settingKey,
      room.previousSignatures,
      room.caseEngine,
      room.difficulty,
      room.caseHistory
    );
    const culprit = caseData.suspects.find((s) => s.id === caseData.culpritId);
    room.previousSignatures.add(`${caseData.title}|${caseData.victimName}|${culprit?.name ?? ''}`);
    room.caseHistory.push(summarizeCaseHistory(caseData));
    if (room.caseHistory.length > 8) {
      room.caseHistory = room.caseHistory.slice(-8);
    }

    room.caseData = caseData;
    room.aiFailure = null;
    room.notice = options.approvedFastSearch ? FAST_SEARCH_APPROVED_NOTICE : null;
    room.clueStates = new Map(
      caseData.clues.map((c) => [
        c.id,
        { discoveredById: null, discoveredByName: null, shared: false, viewedBy: [] },
      ])
    );
    room.interrogations = [];
    room.accusations.clear();
    room.stats.clear();
    room.resolution = null;
    room.phase = 'BRIEFING';
    room.round = 1;
    assignRoles(room);
    for (const player of room.players) {
      player.caseScore = 0;
      player.hasAccused = false;
      player.rolePerkUsed = false;
    }
    resetRoundState(room);
    systemChat(room, `فتح ملف قضية جديد: «${caseData.title}». اقرأوا الموجز واستعدوا للتحقيق.`);
    if (room.notice) systemChat(room, room.notice);
    room.isGenerating = false;
    startPhaseTimer(room);
    broadcast(room);
    scheduleBots(room);
  } catch (err) {
    room.isGenerating = false;
    if (err instanceof AiCaseGenerationError) {
      room.aiFailure = {
        message: err.message,
        canRetry: true,
        source,
        attempts: attemptsSoFar + 1,
      };
      systemChat(
        room,
        'تعذّر توليد القضية بالتأليف الإبداعي. لن ننتقل إلى البحث السريع إلا بموافقة المضيف: يمكنه إعادة المحاولة أو الموافقة على البحث السريع.'
      );
    } else {
      room.error = 'تعذر توليد القضية. حاول مرة أخرى.';
    }
    broadcast(room);
  }
}

// ---------------------------------------------------------------------------
// Bots
// ---------------------------------------------------------------------------

function makeBotPlayer(room: RoomState): RoomPlayer {
  const usedNames = new Set(room.players.map((p) => p.name));
  const name = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `المحقق الآلي ${room.players.length + 1}`;
  return {
    id: `bot-${randomUUID()}`,
    name,
    role: 'analyst',
    roleTitle: 'محلل القضية',
    isHost: false,
    connected: true,
    actionPoints: DIFFICULTY_CONFIG[room.difficulty].actionPoints,
    ready: false,
    hasAccused: false,
    isBot: true,
    caseScore: 0,
    totalScore: 0,
    rolePerkUsed: false,
    ws: null,
    reconnectToken: '',
  };
}

function ensureBots(room: RoomState): void {
  if (!room.botsEnabled) {
    room.players = room.players.filter((p) => !p.isBot);
    return;
  }
  while (room.players.length < MAX_PLAYERS) {
    room.players.push(makeBotPlayer(room));
  }
  assignRoles(room);
}

function botDelay(): number {
  if (BOT_DELAY_MS > 0) return BOT_DELAY_MS;
  return 800 + Math.floor(Math.random() * 900);
}

function scheduleBots(room: RoomState): void {
  room.botGeneration++;
  const generation = room.botGeneration;
  for (const bot of room.players.filter((p) => p.isBot)) {
    setTimeout(() => {
      void botStep(room, bot.id, generation);
    }, botDelay());
  }
}

async function botStep(room: RoomState, botId: string, generation: number): Promise<void> {
  if (generation !== room.botGeneration) return;
  if (!rooms.has(room.code)) return;
  if (connectedHumans(room).length === 0) return;
  const bot = room.players.find((p) => p.id === botId && p.isBot);
  if (!bot || !room.caseData) return;
  if (room.phase !== 'BRIEFING' && room.phase !== 'INVESTIGATION' && room.phase !== 'ACCUSATION') return;

  let memory = room.botMemory.get(botId);
  if (!memory) {
    memory = { interrogatedThisRound: new Set(), chattedThisRound: false, stepsThisPhase: 0 };
    room.botMemory.set(botId, memory);
  }
  if (memory.stepsThisPhase > 40) return;
  memory.stepsThisPhase++;

  const view: BotView = {
    phase: room.phase,
    round: room.round,
    caseData: projectCaseForPlayer(room.caseData, room.clueStates, bot.id, room.round, bot.role),
    interrogations: room.interrogations.filter((e) => e.shared || e.playerId === bot.id),
    me: publicPlayer(bot),
    interrogatedThisRound: memory.interrogatedThisRound,
    chattedThisRound: memory.chattedThisRound,
  };

  const action = decideBotAction(view, room.difficulty, Math.random);
  switch (action.kind) {
    case 'ready':
      performReady(room, bot);
      return;
    case 'inspect':
      performInspect(room, bot, action.clueId);
      break;
    case 'share_clue':
      performShareClue(room, bot, action.clueId);
      break;
    case 'share_interrogation':
      performShareInterrogation(room, bot, action.entryId);
      break;
    case 'interrogate': {
      const suspect = room.caseData.suspects.find((s) => s.id === action.suspectId);
      memory.interrogatedThisRound.add(action.suspectId);
      await performInterrogate(
        room,
        bot,
        action.suspectId,
        suspect?.suggestedQuestions[action.presetIndex] ?? 'أين كنت وقت الجريمة؟',
        action.presetIndex
      );
      break;
    }
    case 'chat':
      memory.chattedThisRound = true;
      pushChat(room, {
        id: randomUUID(),
        playerId: bot.id,
        playerName: bot.name,
        text: action.text,
        type: 'chat',
        timestamp: Date.now(),
      });
      broadcast(room);
      break;
    case 'accuse':
      performAccuse(room, bot, action.culpritId, action.weapon, action.motive);
      return;
    case 'wait':
      return;
  }

  // Keep acting until the bot readies/accuses or the phase changes.
  if (generation === room.botGeneration && rooms.has(room.code)) {
    setTimeout(() => {
      void botStep(room, botId, generation);
    }, botDelay());
  }
}

// ---------------------------------------------------------------------------
// Player actions (shared by humans and bots)
// ---------------------------------------------------------------------------

type ActionResult = { ok: true } | { ok: false; error: string };

function performInspect(room: RoomState, player: RoomPlayer, clueId: string): ActionResult {
  if (!room.caseData) return { ok: false, error: 'لا توجد قضية نشطة حاليًا.' };
  const clue = room.caseData.clues.find((c) => c.id === clueId);
  const state = room.clueStates.get(clueId);
  if (!clue || !state) return { ok: false, error: 'الدليل المطلوب غير موجود.' };

  const check = canInspectClue({
    player: publicPlayer(player),
    clue: {
      roundAvailable: clue.roundAvailable,
      discoveredById: state.discoveredById,
      viewedByViewer: state.viewedBy.includes(player.id),
    },
    currentRound: room.round,
    phase: room.phase,
  });
  if (!check.ok) return { ok: false, error: check.reason };

  // Role perks: forensic previews forensic clues free, analyst previews records free.
  const freePerk =
    !player.rolePerkUsed &&
    ((player.role === 'forensic' && clue.category === 'forensic') ||
      (player.role === 'analyst' && clue.category === 'records'));
  if (freePerk) {
    player.rolePerkUsed = true;
  } else {
    player.actionPoints -= 1;
  }

  const stats = statsFor(room, player.id);
  if (state.discoveredById === null) {
    state.discoveredById = player.id;
    state.discoveredByName = player.name;
    stats.discoveries++;
    systemChat(room, `اكتشف ${player.name} دليلًا جديدًا: «${clue.title}».`);
  } else {
    state.viewedBy.push(player.id);
    stats.privateViews++;
  }
  refreshCaseScore(room, player);
  broadcast(room);
  return { ok: true };
}

function performShareClue(room: RoomState, player: RoomPlayer, clueId: string): ActionResult {
  if (!room.caseData) return { ok: false, error: 'لا توجد قضية نشطة حاليًا.' };
  if (room.phase !== 'INVESTIGATION') {
    return { ok: false, error: 'مشاركة الأدلة متاحة فقط أثناء مرحلة التحقيق.' };
  }
  const clue = room.caseData.clues.find((c) => c.id === clueId);
  const state = room.clueStates.get(clueId);
  if (!clue || !state) return { ok: false, error: 'الدليل المطلوب غير موجود.' };
  if (state.discoveredById !== player.id) {
    return { ok: false, error: 'يمكنك مشاركة الأدلة التي اكتشفتها بنفسك فقط.' };
  }
  if (state.shared) return { ok: false, error: 'هذا الدليل مشترك مع الفريق بالفعل.' };

  state.shared = true;
  const stats = statsFor(room, player.id);
  stats.shares++;
  // Sharing pays: first share each round refunds 1 AP (capped at the round allowance).
  if (!room.shareRefundUsed.has(player.id)) {
    room.shareRefundUsed.add(player.id);
    player.actionPoints = Math.min(
      DIFFICULTY_CONFIG[room.difficulty].actionPoints,
      player.actionPoints + 1
    );
  }
  refreshCaseScore(room, player);
  systemChat(room, `شارك ${player.name} دليل «${clue.title}» مع فريق التحقيق.`);
  broadcast(room);
  return { ok: true };
}

async function performInterrogate(
  room: RoomState,
  player: RoomPlayer,
  suspectId: string,
  question: string,
  presetIndex?: number
): Promise<ActionResult> {
  if (!room.caseData) return { ok: false, error: 'لا توجد قضية نشطة حاليًا.' };
  if (room.phase !== 'INVESTIGATION') {
    return { ok: false, error: 'الاستجواب متاح فقط أثناء مرحلة التحقيق.' };
  }
  const suspect = room.caseData.suspects.find((s) => s.id === suspectId);
  if (!suspect) return { ok: false, error: 'المشتبه به المطلوب غير موجود.' };

  // Role perk: the interrogator's first preset question each round is free.
  const freePerk = !player.rolePerkUsed && player.role === 'interrogator' && presetIndex !== undefined;
  if (!freePerk && player.actionPoints < 1) {
    return { ok: false, error: 'نفدت نقاط التحقيق لديك في هذه الجولة.' };
  }
  if (freePerk) {
    player.rolePerkUsed = true;
  } else {
    player.actionPoints -= 1;
  }

  const answer = await generateSuspectReply({
    caseData: room.caseData,
    suspect,
    question,
    presetIndex,
    engine: room.caseEngine,
    round: room.round,
  });

  room.interrogations.push({
    id: randomUUID(),
    playerId: player.id,
    playerName: player.name,
    suspectId: suspect.id,
    suspectName: suspect.name,
    question,
    answer,
    shared: false,
    timestamp: Date.now(),
  });
  if (room.interrogations.length > INTERROGATION_CAP) {
    room.interrogations.splice(0, room.interrogations.length - INTERROGATION_CAP);
  }
  statsFor(room, player.id).interrogations++;
  refreshCaseScore(room, player);
  broadcast(room);
  return { ok: true };
}

function performShareInterrogation(room: RoomState, player: RoomPlayer, entryId: string): ActionResult {
  if (room.phase !== 'INVESTIGATION') {
    return { ok: false, error: 'مشاركة الاستجوابات متاحة فقط أثناء مرحلة التحقيق.' };
  }
  const entry = room.interrogations.find((e) => e.id === entryId);
  if (!entry) return { ok: false, error: 'الاستجواب المطلوب غير موجود.' };
  if (entry.playerId !== player.id) {
    return { ok: false, error: 'يمكنك مشاركة استجواباتك الخاصة فقط.' };
  }
  if (entry.shared) return { ok: false, error: 'هذا الاستجواب مشترك مع الفريق بالفعل.' };

  entry.shared = true;
  statsFor(room, player.id).interrogationShares++;
  refreshCaseScore(room, player);
  systemChat(room, `شارك ${player.name} إفادة ${entry.suspectName} مع فريق التحقيق.`);
  broadcast(room);
  return { ok: true };
}

function performReady(room: RoomState, player: RoomPlayer): ActionResult {
  if (room.phase !== 'BRIEFING' && room.phase !== 'INVESTIGATION') {
    return { ok: false, error: 'الاستعداد متاح فقط أثناء الموجز أو التحقيق.' };
  }
  player.ready = true; // latches: ready never toggles off
  broadcast(room);
  maybeAdvance(room);
  return { ok: true };
}

function performAccuse(
  room: RoomState,
  player: RoomPlayer,
  culpritId: string,
  weapon: string,
  motive: string
): ActionResult {
  if (!room.caseData) return { ok: false, error: 'لا توجد قضية نشطة حاليًا.' };
  if (room.phase !== 'ACCUSATION') {
    return { ok: false, error: 'الاتهام متاح فقط في مرحلة الاتهام النهائي.' };
  }
  if (room.accusations.has(player.id)) {
    return { ok: false, error: 'لقد ثبّتّ اتهامك بالفعل ولا يمكن تغييره.' };
  }
  const validation = validateAccusationValues({ culpritId, weapon, motive }, room.caseData);
  if (!validation.ok) return { ok: false, error: validation.reason };

  room.accusations.set(player.id, {
    playerId: player.id,
    culpritId,
    weapon,
    motive,
    submittedAt: Date.now(),
    timeLeftMs: room.phaseEndsAt ? Math.max(0, room.phaseEndsAt - Date.now()) : 0,
  });
  player.hasAccused = true;
  systemChat(room, `ثبّت ${player.name} اتهامه النهائي.`);
  broadcast(room);
  maybeAdvance(room);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Room membership
// ---------------------------------------------------------------------------

function newHumanPlayer(name: string, isHost: boolean, ws: WebSocket): RoomPlayer {
  return {
    id: randomUUID(),
    name,
    role: 'lead',
    roleTitle: 'المحقق الرئيسي',
    isHost,
    connected: true,
    actionPoints: 2,
    ready: false,
    hasAccused: false,
    isBot: false,
    caseScore: 0,
    totalScore: 0,
    rolePerkUsed: false,
    ws,
    reconnectToken: makeReconnectToken(),
  };
}

function sendJoined(ws: WebSocket, room: RoomState, player: RoomPlayer): void {
  send(ws, {
    type: 'session:joined',
    roomCode: room.code,
    playerId: player.id,
    reconnectToken: player.reconnectToken,
    state: projectState(room, player.id),
  });
}

function handleCreate(ws: WebSocket, meta: ConnectionMeta, event: Extract<ClientEvent, { type: 'room:create' }>): void {
  if (!meta.roomOps.allow(10, 60_000) || !ipWindow(ipRoomOps, meta.ip).allow(120, 60_000)) {
    sendError(ws, 'طلبات كثيرة جدًا. انتظر قليلًا ثم حاول مجدداً.');
    return;
  }
  const name = sanitizePlayerName(event.playerName);
  const room: RoomState = {
    code: makeUniqueRoomCode(),
    theme: event.theme ?? 'random',
    caseEngine: 'ai',
    difficulty: 'classic',
    botsEnabled: true,
    phase: 'LOBBY',
    round: 1,
    players: [],
    caseData: null,
    clueStates: new Map(),
    interrogations: [],
    chat: [],
    accusations: new Map(),
    stats: new Map(),
    shareRefundUsed: new Set(),
    resolution: null,
    isGenerating: false,
    error: null,
    notice: null,
    aiFailure: null,
    phaseEndsAt: null,
    phaseDurationMs: 0,
    phaseTimer: null,
    botGeneration: 0,
    botMemory: new Map(),
    previousSignatures: new Set(),
    caseHistory: [],
    lastActivityAt: Date.now(),
  };
  const host = newHumanPlayer(name, true, ws);
  room.players.push(host);
  ensureBots(room);
  rooms.set(room.code, room);
  (ws as unknown as { __binding?: { roomCode: string; playerId: string } }).__binding = {
    roomCode: room.code,
    playerId: host.id,
  };
  sendJoined(ws, room, host);
  broadcast(room);
}

function handleJoin(ws: WebSocket, meta: ConnectionMeta, event: Extract<ClientEvent, { type: 'room:join' }>): void {
  if (!meta.roomOps.allow(20, 60_000) || !ipWindow(ipRoomOps, meta.ip).allow(120, 60_000)) {
    sendError(ws, 'طلبات كثيرة جدًا. انتظر قليلًا ثم حاول مجدداً.');
    return;
  }
  const room = rooms.get(event.roomCode);
  if (!room) {
    sendError(ws, 'لم يتم العثور على غرفة بهذا الرمز. تأكد من الرمز وحاول مجدداً.');
    return;
  }
  const name = sanitizePlayerName(event.playerName);
  const humans = room.players.filter((p) => !p.isBot);
  const validation = validateRoomJoin({
    playerCount: humans.length,
    phase: room.phase,
    playerName: name,
    existingNames: humans.map((p) => p.name),
  });
  if (!validation.ok) {
    sendError(ws, validation.reason);
    return;
  }
  // Free a seat by removing one bot when bots filled the room.
  if (room.players.length >= MAX_PLAYERS) {
    const botIndex = room.players.findIndex((p) => p.isBot);
    if (botIndex >= 0) room.players.splice(botIndex, 1);
  }
  const player = newHumanPlayer(name, false, ws);
  room.players.push(player);
  assignRoles(room);
  room.lastActivityAt = Date.now();
  (ws as unknown as { __binding?: { roomCode: string; playerId: string } }).__binding = {
    roomCode: room.code,
    playerId: player.id,
  };
  sendJoined(ws, room, player);
  systemChat(room, `انضم ${name} إلى فريق التحقيق.`);
  broadcast(room);
}

function handleReconnect(
  ws: WebSocket,
  meta: ConnectionMeta,
  event: Extract<ClientEvent, { type: 'room:reconnect' }>
): void {
  if (!meta.roomOps.allow(20, 60_000) || !ipWindow(ipRoomOps, meta.ip).allow(120, 60_000)) {
    sendError(ws, 'طلبات كثيرة جدًا. انتظر قليلًا ثم حاول مجدداً.');
    return;
  }
  const room = rooms.get(event.roomCode);
  const player = room?.players.find((p) => p.id === event.playerId && !p.isBot);
  if (!room || !player || !tokenMatches(player.reconnectToken, event.reconnectToken)) {
    sendError(ws, 'تعذر استعادة جلستك السابقة. انضم إلى الغرفة من جديد.');
    return;
  }
  if (player.ws && player.ws !== ws && player.ws.readyState === WebSocket.OPEN) {
    player.ws.close(4000, 'replaced');
  }
  player.ws = ws;
  player.connected = true;
  player.reconnectToken = makeReconnectToken(); // rotate on every reconnect
  if (!room.players.some((p) => p.isHost)) {
    player.isHost = true;
  }
  room.lastActivityAt = Date.now();
  (ws as unknown as { __binding?: { roomCode: string; playerId: string } }).__binding = {
    roomCode: room.code,
    playerId: player.id,
  };
  sendJoined(ws, room, player);
  broadcast(room);
  scheduleBots(room);
}

function handleDisconnect(ws: WebSocket): void {
  const binding = (ws as unknown as { __binding?: { roomCode: string; playerId: string } }).__binding;
  if (!binding) return;
  const room = rooms.get(binding.roomCode);
  if (!room) return;
  const player = room.players.find((p) => p.id === binding.playerId);
  if (!player || player.ws !== ws) return;
  player.connected = false;
  player.ws = null;
  room.lastActivityAt = Date.now();

  if (player.isHost) {
    const nextHost = room.players.find((p) => !p.isBot && p.connected);
    if (nextHost) {
      player.isHost = false;
      nextHost.isHost = true;
      systemChat(room, `غادر المضيف، وأصبح ${nextHost.name} مضيف الغرفة.`);
    }
    // With no connected human to inherit the seat, the disconnected host
    // keeps the role so reconnecting restores host-only actions (such as a
    // pending AI retry/approve decision).
  }
  broadcast(room);
  // Re-evaluate completion: the leaver may have been the last blocker.
  maybeAdvance(room);
}

// ---------------------------------------------------------------------------
// Event dispatch
// ---------------------------------------------------------------------------

async function dispatchBoundEvent(
  ws: WebSocket,
  meta: ConnectionMeta,
  room: RoomState,
  player: RoomPlayer,
  event: ClientEvent
): Promise<void> {
  room.lastActivityAt = Date.now();
  const fail = (result: ActionResult) => {
    if (!result.ok) sendError(ws, result.error);
  };
  const hostOnly = (): boolean => {
    if (!player.isHost) {
      sendError(ws, 'هذا الإجراء متاح لمضيف الغرفة فقط.');
      return false;
    }
    return true;
  };

  switch (event.type) {
    case 'room:set_theme':
      if (!hostOnly()) return;
      if (room.phase !== 'LOBBY' && room.phase !== 'RESOLUTION') {
        sendError(ws, 'يمكن تغيير موضوع القضية في الردهة فقط.');
        return;
      }
      room.theme = event.theme;
      broadcast(room);
      return;
    case 'room:set_engine':
      if (!hostOnly()) return;
      if (room.phase !== 'LOBBY' && room.phase !== 'RESOLUTION') {
        sendError(ws, 'يمكن تغيير محرك القضايا في الردهة فقط.');
        return;
      }
      if (room.aiFailure) {
        sendError(
          ws,
          'بانتظار قرارك بشأن فشل التأليف الإبداعي: أعد المحاولة أو وافق على البحث السريع من رسالة القرار.'
        );
        return;
      }
      room.caseEngine = event.engine;
      broadcast(room);
      return;
    case 'room:set_difficulty':
      if (!hostOnly()) return;
      if (room.phase !== 'LOBBY' && room.phase !== 'RESOLUTION') {
        sendError(ws, 'يمكن تغيير الصعوبة في الردهة فقط.');
        return;
      }
      room.difficulty = event.difficulty;
      broadcast(room);
      return;
    case 'room:set_bots':
      if (!hostOnly()) return;
      if (room.phase !== 'LOBBY') {
        sendError(ws, 'يمكن تغيير المحققين الآليين في الردهة فقط.');
        return;
      }
      room.botsEnabled = event.enabled;
      ensureBots(room);
      broadcast(room);
      return;
    case 'game:start': {
      if (!hostOnly()) return;
      if (room.phase !== 'LOBBY') {
        sendError(ws, 'اللعبة بدأت بالفعل.');
        return;
      }
      if (room.aiFailure) {
        sendError(
          ws,
          'بانتظار قرارك بشأن فشل التأليف الإبداعي: أعد المحاولة أو وافق على البحث السريع من رسالة القرار.'
        );
        return;
      }
      if (!canStartGame(room.players.map(publicPlayer), room.isGenerating, room.botsEnabled)) {
        sendError(
          ws,
          room.botsEnabled
            ? 'يلزم محقق بشري واحد على الأقل لبدء التحقيق.'
            : 'يلزم من 2 إلى 4 محققين متصلين لبدء التحقيق، أو فعّل المحققين الآليين للعب منفردًا.'
        );
        return;
      }
      await startOrRestartCase(room, 'start');
      return;
    }
    case 'game:play_again':
      if (!hostOnly()) return;
      if (room.phase !== 'RESOLUTION') {
        sendError(ws, 'إعادة اللعب متاحة بعد كشف الحقيقة فقط.');
        return;
      }
      if (room.aiFailure) {
        sendError(
          ws,
          'بانتظار قرارك بشأن فشل التأليف الإبداعي: أعد المحاولة أو وافق على البحث السريع من رسالة القرار.'
        );
        return;
      }
      if (!canStartGame(room.players.map(publicPlayer), room.isGenerating, room.botsEnabled)) {
        sendError(ws, 'لا يوجد محققون متصلون بما يكفي لبدء قضية جديدة.');
        return;
      }
      await startOrRestartCase(room, 'rematch');
      return;
    case 'game:retry_ai_generation':
    case 'game:approve_fast_search': {
      if (!hostOnly()) return;
      const failure = room.aiFailure;
      if (!failure) {
        sendError(ws, 'لا توجد محاولة تأليف إبداعي فاشلة بانتظار قرارك الآن.');
        return;
      }
      if (room.isGenerating) {
        sendError(ws, 'جارٍ توليد القضية الآن. انتظر انتهاء المحاولة الحالية.');
        return;
      }
      const expectedPhase = failure.source === 'start' ? 'LOBBY' : 'RESOLUTION';
      if (room.phase !== expectedPhase || room.caseEngine !== 'ai') {
        sendError(ws, 'قرار التأليف الإبداعي غير متاح في حالة الغرفة الحالية.');
        return;
      }
      if (!canStartGame(room.players.map(publicPlayer), room.isGenerating, room.botsEnabled)) {
        sendError(ws, 'لا يوجد محققون متصلون بما يكفي لبدء القضية الآن.');
        return;
      }
      if (event.type === 'game:approve_fast_search') {
        room.caseEngine = 'fast';
        room.aiFailure = null;
        systemChat(room, `وافق المضيف ${player.name} على المتابعة بالبحث السريع.`);
        await startOrRestartCase(room, failure.source, { approvedFastSearch: true });
      } else {
        systemChat(room, `يعيد المضيف ${player.name} محاولة التأليف الإبداعي.`);
        await startOrRestartCase(room, failure.source);
      }
      return;
    }
    case 'game:ready_investigate':
      if (room.phase !== 'BRIEFING') {
        sendError(ws, 'الاستعداد للتحقيق متاح أثناء الموجز فقط.');
        return;
      }
      fail(performReady(room, player));
      return;
    case 'round:ready_advance':
      if (room.phase !== 'INVESTIGATION') {
        sendError(ws, 'الاستعداد للجولة التالية متاح أثناء التحقيق فقط.');
        return;
      }
      fail(performReady(room, player));
      return;
    case 'game:force_advance':
      if (!hostOnly()) return;
      if (room.phase !== 'BRIEFING' && room.phase !== 'INVESTIGATION' && room.phase !== 'ACCUSATION') {
        sendError(ws, 'التقديم القسري متاح أثناء الموجز أو التحقيق أو الاتهام فقط.');
        return;
      }
      systemChat(room, `قدّم المضيف ${player.name} التحقيق إلى الخطوة التالية.`);
      advancePhase(room);
      return;
    case 'game:extend_time': {
      if (player.role !== 'lead') {
        sendError(ws, 'تمديد الوقت قدرة خاصة بالمحقق الرئيسي فقط.');
        return;
      }
      if (player.rolePerkUsed) {
        sendError(ws, 'لقد استخدمت قدرة تمديد الوقت في هذه القضية بالفعل.');
        return;
      }
      if (!room.phaseEndsAt || !room.phaseTimer) {
        sendError(ws, 'لا يوجد مؤقت نشط لتمديده الآن.');
        return;
      }
      player.rolePerkUsed = true;
      room.phaseEndsAt += 30_000;
      room.phaseDurationMs += 30_000;
      clearTimeout(room.phaseTimer);
      room.phaseTimer = setTimeout(() => {
        room.phaseTimer = null;
        room.phaseEndsAt = null;
        if (connectedHumans(room).length === 0) return;
        systemChat(room, 'انتهى وقت المرحلة، وانتقل التحقيق تلقائيًا إلى الخطوة التالية.');
        advancePhase(room);
      }, Math.max(0, room.phaseEndsAt - Date.now()));
      systemChat(room, `مدّد المحقق الرئيسي ${player.name} وقت المرحلة 30 ثانية.`);
      broadcast(room);
      return;
    }
    case 'clue:inspect':
      fail(performInspect(room, player, event.clueId));
      return;
    case 'clue:share':
      fail(performShareClue(room, player, event.clueId));
      return;
    case 'suspect:interrogate':
      fail(await performInterrogate(room, player, event.suspectId, event.question, event.presetIndex));
      return;
    case 'interrogation:share':
      fail(performShareInterrogation(room, player, event.entryId));
      return;
    case 'chat:send': {
      if (!meta.chat.allow(20, 10_000)) {
        sendError(ws, 'ترسل رسائل بسرعة كبيرة. انتظر قليلًا.');
        return;
      }
      const text = sanitizeChatText(event.text);
      if (!text) {
        sendError(ws, 'يرجى كتابة رسالة صالحة.');
        return;
      }
      pushChat(room, {
        id: randomUUID(),
        playerId: player.id,
        playerName: player.name,
        text,
        type: 'chat',
        timestamp: Date.now(),
      });
      broadcast(room);
      return;
    }
    case 'game:accuse':
      fail(performAccuse(room, player, event.culpritId, event.weapon, event.motive));
      return;
    default:
      sendError(ws, 'رسالة غير معروفة. حدّث الصفحة وحاول مجدداً.');
  }
}

// ---------------------------------------------------------------------------
// HTTP + WebSocket servers
// ---------------------------------------------------------------------------

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = createHttpServer(app);
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!ipWindow(ipApiHits, ip).allow(60, 60_000)) {
      res.status(429).json({ exists: false, error: 'طلبات كثيرة جدًا. انتظر قليلًا ثم حاول مجدداً.' });
      return;
    }
    const code = normalizeRoomCode(req.params.code || '');
    const room = rooms.get(code);
    if (!room) {
      res.json({ exists: false });
      return;
    }
    res.json({ exists: true, code: room.code, phase: room.phase, playerCount: room.players.length });
  });

  const wss = new WebSocketServer({ server: httpServer, maxPayload: MAX_PAYLOAD_BYTES });

  wss.on('connection', (ws, req) => {
    const meta: ConnectionMeta = {
      ip: req.socket.remoteAddress || 'unknown',
      events: new RateWindow(),
      chat: new RateWindow(),
      roomOps: new RateWindow(),
    };

    ws.on('message', (data) => {
      void (async () => {
        try {
          if (!meta.events.allow(300, 10_000)) {
            sendError(ws, 'طلبات كثيرة جدًا. انتظر قليلًا ثم حاول مجدداً.');
            return;
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(data.toString());
          } catch {
            sendError(ws, 'رسالة غير صالحة: تعذر قراءة البيانات المرسلة.');
            return;
          }
          const validation = validateClientEvent(parsed);
          if (!validation.ok) {
            sendError(ws, validation.error);
            return;
          }
          const event = validation.event;

          if (event.type === 'room:create') {
            handleCreate(ws, meta, event);
            return;
          }
          if (event.type === 'room:join') {
            handleJoin(ws, meta, event);
            return;
          }
          if (event.type === 'room:reconnect') {
            handleReconnect(ws, meta, event);
            return;
          }

          const binding = (ws as unknown as { __binding?: { roomCode: string; playerId: string } })
            .__binding;
          if (!binding) {
            sendError(ws, 'انضم إلى غرفة أولًا قبل تنفيذ هذا الإجراء.');
            return;
          }
          const room = rooms.get(binding.roomCode);
          const player = room?.players.find((p) => p.id === binding.playerId);
          if (!room || !player || player.ws !== ws) {
            sendError(ws, 'انتهت جلستك في هذه الغرفة. انضم من جديد.');
            return;
          }
          await dispatchBoundEvent(ws, meta, room, player, event);
        } catch {
          sendError(ws, 'حدث خطأ غير متوقع. حاول مرة أخرى.');
        }
      })();
    });

    ws.on('close', () => handleDisconnect(ws));
    ws.on('error', () => handleDisconnect(ws));
  });

  // Prune rooms abandoned by every human (bots alone do not keep a room alive).
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (connectedHumans(room).length === 0 && now - room.lastActivityAt > ROOM_IDLE_MS) {
        clearPhaseTimer(room);
        rooms.delete(code);
      }
    }
  }, 60_000);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, () => {
    console.log(`Sankarv server listening on http://localhost:${PORT}`);
  });
}

void startServer();
