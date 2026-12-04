import 'dotenv/config';
import express from 'express';
import { createServer as createHttpServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  AccusationSubmission,
  CaseEngine,
  CaseSecret,
  CaseTheme,
  ChatMessage,
  ClientEvent,
  GamePhase,
  InterrogationLogEntry,
  PlayerInfo,
  ResolutionSummary,
  RoomPublicState,
  ServerEvent,
} from './src/shared/types';
import {
  ACTION_POINTS_PER_ROUND,
  MAX_ROUNDS,
  areAllActivePlayersReady,
  assignDetectiveRole,
  buildResolutionSummary,
  canInspectClue,
  canStartGame,
  generateRoomCode,
  getNextRoundTransition,
  normalizeRoomCode,
  projectCaseForPlayer,
  resolveSettingKey,
  sanitizePlayerName,
  validateRoomJoin,
} from './src/game/rules';
import {
  generateDynamicCase,
  generateSuspectReply,
  hasConfiguredAiKey,
} from './server/caseGenerator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ServerPlayer extends PlayerInfo {
  ws: WebSocket | null;
}

interface ClueRuntimeState {
  discoveredById: string | null;
  discoveredByName: string | null;
  shared: boolean;
}

interface ServerRoom {
  code: string;
  theme: CaseTheme;
  caseEngine: CaseEngine;
  phase: GamePhase;
  round: number;
  players: Map<string, ServerPlayer>;
  caseSecret: CaseSecret | null;
  clueStates: Map<string, ClueRuntimeState>;
  interrogations: InterrogationLogEntry[];
  chat: ChatMessage[];
  accusations: Map<string, AccusationSubmission>;
  resolution: ResolutionSummary | null;
  previousSignatures: Set<string>;
  isGenerating: boolean;
  error: string | null;
  lastActivityAt: number;
}

const rooms = new Map<string, ServerRoom>();

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sendEvent(ws: WebSocket | null, event: ServerEvent) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function buildPublicStateForPlayer(room: ServerRoom, viewerId: string): RoomPublicState {
  const players: PlayerInfo[] = Array.from(room.players.values()).map(
    ({ ws: _ws, ...rest }) => rest
  );

  const visibleInterrogations = room.interrogations.filter(
    (entry) => entry.shared || entry.playerId === viewerId
  );

  return {
    code: room.code,
    theme: room.theme,
    caseEngine: room.caseEngine,
    phase: room.phase,
    round: room.round,
    maxRounds: MAX_ROUNDS,
    players,
    caseData: room.caseSecret
      ? projectCaseForPlayer(room.caseSecret, room.clueStates, viewerId, room.round)
      : null,
    interrogations: visibleInterrogations,
    chat: room.chat.slice(-80),
    resolution: room.resolution,
    isGenerating: room.isGenerating,
    error: room.error,
  };
}

function broadcastRoomState(room: ServerRoom) {
  room.lastActivityAt = Date.now();
  for (const player of room.players.values()) {
    if (player.ws && player.ws.readyState === WebSocket.OPEN) {
      sendEvent(player.ws, {
        type: 'room:state',
        state: buildPublicStateForPlayer(room, player.id),
      });
    }
  }
}

function pushSystemChat(room: ServerRoom, text: string, type: 'system' | 'pin' = 'system') {
  room.chat.push({
    id: createId('msg'),
    playerId: 'system',
    playerName: 'ملف القضية',
    text,
    type,
    timestamp: Date.now(),
  });
}

function reassignHostIfNeeded(room: ServerRoom) {
  const players = Array.from(room.players.values());
  const currentHost = players.find((p) => p.isHost && p.connected);
  if (currentHost) return;
  const nextConnected = players.find((p) => p.connected);
  if (nextConnected) {
    for (const p of players) {
      p.isHost = p.id === nextConnected.id;
    }
  }
}

async function startOrRestartCase(room: ServerRoom) {
  if (room.isGenerating) return;
  room.isGenerating = true;
  room.error = null;
  broadcastRoomState(room);

  try {
    const settingKey = resolveSettingKey(room.theme);
    const generated = await generateDynamicCase(
      settingKey,
      room.previousSignatures,
      room.caseEngine
    );
    const culprit = generated.suspects.find((s) => s.isCulprit);
    room.previousSignatures.add(
      `${generated.title}|${generated.victimName}|${culprit?.name ?? ''}`
    );

    room.caseSecret = generated;
    room.clueStates = new Map();
    for (const clue of generated.clues) {
      room.clueStates.set(clue.id, {
        discoveredById: null,
        discoveredByName: null,
        shared: false,
      });
    }

    room.interrogations = [];
    room.accusations.clear();
    room.resolution = null;
    room.round = 1;
    room.phase = 'BRIEFING';
    room.chat = [];

    let idx = 0;
    for (const player of room.players.values()) {
      const assigned = assignDetectiveRole(idx++);
      player.role = assigned.role;
      player.roleTitle = assigned.roleTitle;
      player.actionPoints = ACTION_POINTS_PER_ROUND;
      player.ready = false;
      player.hasAccused = false;
    }

    pushSystemChat(
      room,
      `تم فتح قضية جديدة (${generated.caseNumber}): ${generated.title}. راجعوا الملف ثم أكدوا جاهزيتكم.`
    );
  } catch (err: any) {
    console.error('Failed to generate case:', err);
    room.error =
      err?.message || 'تعذر توليد القضية الجديدة. يرجى المحاولة مرة أخرى.';
  } finally {
    room.isGenerating = false;
    broadcastRoomState(room);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      aiEnabled: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = normalizeRoomCode(req.params.code || '');
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'الغرفة غير موجودة.' });
      return;
    }
    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    res.json({
      exists: true,
      code: room.code,
      phase: room.phase,
      playerCount: connectedCount,
    });
  });

  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundRoomCode: string | null = null;
    let boundPlayerId: string | null = null;

    ws.on('message', async (raw) => {
      let event: ClientEvent;
      try {
        event = JSON.parse(raw.toString()) as ClientEvent;
      } catch {
        sendEvent(ws, { type: 'error', message: 'تنسيق الرسالة غير صالح.' });
        return;
      }

      if (event.type === 'room:create') {
        const cleanName = sanitizePlayerName(event.playerName || '');
        if (cleanName.length < 2) {
          sendEvent(ws, {
            type: 'error',
            message: 'يرجى إدخال اسم محقق لا يقل عن حرفين.',
          });
          return;
        }

        let code = generateRoomCode();
        while (rooms.has(code)) {
          code = generateRoomCode();
        }

        const playerId = createId('player');
        const roleInfo = assignDetectiveRole(0);
        const player: ServerPlayer = {
          id: playerId,
          name: cleanName,
          role: roleInfo.role,
          roleTitle: roleInfo.roleTitle,
          isHost: true,
          connected: true,
          actionPoints: ACTION_POINTS_PER_ROUND,
          ready: false,
          hasAccused: false,
          ws,
        };

        const room: ServerRoom = {
          code,
          theme: event.theme || 'random',
          caseEngine: hasConfiguredAiKey() ? 'ai' : 'fast',
          phase: 'LOBBY',
          round: 1,
          players: new Map([[playerId, player]]),
          caseSecret: null,
          clueStates: new Map(),
          interrogations: [],
          chat: [],
          accusations: new Map(),
          resolution: null,
          previousSignatures: new Set(),
          isGenerating: false,
          error: null,
          lastActivityAt: Date.now(),
        };
        pushSystemChat(room, `أنشأ ${cleanName} غرفة التحقيق (${code}). بانتظار انضمام بقية الفريق.`);
        rooms.set(code, room);

        boundRoomCode = code;
        boundPlayerId = playerId;

        sendEvent(ws, {
          type: 'session:joined',
          roomCode: code,
          playerId,
          state: buildPublicStateForPlayer(room, playerId),
        });
        return;
      }

      if (event.type === 'room:join') {
        const code = normalizeRoomCode(event.roomCode || '');
        const room = rooms.get(code);
        if (!room) {
          sendEvent(ws, {
            type: 'error',
            message: 'لم يتم العثور على غرفة بهذا الرمز. تأكد من الرمز وحاول مجدداً.',
          });
          return;
        }

        const existingPlayers = Array.from(room.players.values());
        const validation = validateRoomJoin({
          playerCount: existingPlayers.length,
          phase: room.phase,
          playerName: event.playerName || '',
          existingNames: existingPlayers.map((p) => p.name),
        });

        if (!validation.ok) {
          sendEvent(ws, { type: 'error', message: validation.reason });
          return;
        }

        const playerId = createId('player');
        const roleInfo = assignDetectiveRole(existingPlayers.length);
        const player: ServerPlayer = {
          id: playerId,
          name: validation.cleanName,
          role: roleInfo.role,
          roleTitle: roleInfo.roleTitle,
          isHost: false,
          connected: true,
          actionPoints: ACTION_POINTS_PER_ROUND,
          ready: false,
          hasAccused: false,
          ws,
        };

        room.players.set(playerId, player);
        boundRoomCode = code;
        boundPlayerId = playerId;

        pushSystemChat(room, `انضم المحقق ${player.name} (${player.roleTitle}) إلى الغرفة.`);
        sendEvent(ws, {
          type: 'session:joined',
          roomCode: code,
          playerId,
          state: buildPublicStateForPlayer(room, playerId),
        });
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'room:reconnect') {
        const code = normalizeRoomCode(event.roomCode || '');
        const room = rooms.get(code);
        const existing = room?.players.get(event.playerId);
        if (!room || !existing) {
          sendEvent(ws, {
            type: 'error',
            message: 'انتهت صلاحية الجلسة السابقة. يمكنك الانضمام من جديد.',
          });
          return;
        }
        existing.ws = ws;
        existing.connected = true;
        boundRoomCode = code;
        boundPlayerId = existing.id;
        reassignHostIfNeeded(room);

        sendEvent(ws, {
          type: 'session:joined',
          roomCode: code,
          playerId: existing.id,
          state: buildPublicStateForPlayer(room, existing.id),
        });
        broadcastRoomState(room);
        return;
      }

      // All remaining events require an active room + player
      if (!boundRoomCode || !boundPlayerId) {
        sendEvent(ws, { type: 'error', message: 'أنت غير متصل بأي غرفة حالياً.' });
        return;
      }

      const room = rooms.get(boundRoomCode);
      const player = room?.players.get(boundPlayerId);
      if (!room || !player) {
        sendEvent(ws, { type: 'error', message: 'تعذر العثور على بيانات الغرفة.' });
        return;
      }

      if (event.type === 'room:set_theme') {
        if (!player.isHost || room.phase !== 'LOBBY') return;
        room.theme = event.theme;
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'room:set_engine') {
        if (!player.isHost || room.phase !== 'LOBBY') return;
        room.caseEngine = event.engine;
        room.error = null;
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'game:start') {
        if (!player.isHost) {
          sendEvent(ws, { type: 'error', message: 'فقط منشئ الغرفة يمكنه بدء القضية.' });
          return;
        }
        const playerList = Array.from(room.players.values());
        if (!canStartGame(playerList, room.isGenerating)) {
          sendEvent(ws, {
            type: 'error',
            message: 'يلزم وجود من 2 إلى 4 محققين متصلين لبدء القضية.',
          });
          return;
        }
        await startOrRestartCase(room);
        return;
      }

      if (event.type === 'game:ready_investigate') {
        if (room.phase !== 'BRIEFING') return;
        player.ready = !player.ready;
        const playerList = Array.from(room.players.values());
        if (areAllActivePlayersReady(playerList)) {
          room.phase = 'INVESTIGATION';
          for (const p of playerList) {
            p.ready = false;
            p.actionPoints = ACTION_POINTS_PER_ROUND;
          }
          const round1Twist = room.caseSecret?.twists.find((t) => t.round === 1);
          pushSystemChat(
            room,
            round1Twist
              ? `بدأت الجولة الأولى من ٦ جولات — ${round1Twist.title}: ${round1Twist.description}`
              : 'بدأت الجولة الأولى من التحقيق (٦ جولات). أمام كل محقق نقطتا عمل لفحص الأدلة أو استجواب المشتبه بهم.'
          );
        }
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'clue:inspect') {
        if (!room.caseSecret) return;
        const clue = room.caseSecret.clues.find((c) => c.id === event.clueId);
        const clueState = room.clueStates.get(event.clueId);
        if (!clue || !clueState) return;

        const check = canInspectClue({
          player,
          clue: {
            roundAvailable: clue.roundAvailable,
            discoveredById: clueState.discoveredById,
          },
          currentRound: room.round,
          phase: room.phase,
        });

        if (!check.ok) {
          sendEvent(ws, { type: 'error', message: check.reason });
          return;
        }

        player.actionPoints -= 1;
        clueState.discoveredById = player.id;
        clueState.discoveredByName = player.name;
        pushSystemChat(
          room,
          `فحص ${player.name} الدليل "${clue.title}".`
        );
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'clue:share') {
        if (room.phase !== 'INVESTIGATION' || !room.caseSecret) return;
        const clue = room.caseSecret.clues.find((c) => c.id === event.clueId);
        const clueState = room.clueStates.get(event.clueId);
        if (!clue || !clueState) return;
        if (clueState.discoveredById !== player.id || clueState.shared) return;

        clueState.shared = true;
        pushSystemChat(
          room,
          `شارك ${player.name} تفاصيل "${clue.title}" على اللوحة المشتركة: ${clue.detail}`,
          'pin'
        );
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'suspect:interrogate') {
        if (room.phase !== 'INVESTIGATION' || !room.caseSecret) return;
        if (player.actionPoints < 1) {
          sendEvent(ws, {
            type: 'error',
            message: 'نفدت نقاط التحقيق لديك في هذه الجولة.',
          });
          return;
        }
        const suspect = room.caseSecret.suspects.find(
          (s) => s.id === event.suspectId
        );
        if (!suspect) return;

        const cleanQuestion = event.question.trim().slice(0, 180);
        if (cleanQuestion.length < 3) {
          sendEvent(ws, {
            type: 'error',
            message: 'يرجى كتابة سؤال واضح لا يقل عن 3 أحرف.',
          });
          return;
        }

        player.actionPoints -= 1;
        broadcastRoomState(room);

        try {
          const answer = await generateSuspectReply({
            caseData: room.caseSecret,
            suspect,
            question: cleanQuestion,
            presetIndex: event.presetIndex,
            engine: room.caseEngine,
            round: room.round,
          });

          room.interrogations.unshift({
            id: createId('int'),
            suspectId: suspect.id,
            suspectName: suspect.name,
            playerId: player.id,
            playerName: player.name,
            question: cleanQuestion,
            answer,
            shared: false,
            timestamp: Date.now(),
          });
          pushSystemChat(
            room,
            `أجرى ${player.name} استجواباً مع ${suspect.name}.`
          );
          broadcastRoomState(room);
        } catch (err: any) {
          // Refund AP on failure
          player.actionPoints += 1;
          sendEvent(ws, {
            type: 'error',
            message: err?.message || 'تعذر استجواب المشتبه به حالياً.',
          });
          broadcastRoomState(room);
        }
        return;
      }

      if (event.type === 'interrogation:share') {
        const entry = room.interrogations.find((e) => e.id === event.entryId);
        if (!entry || entry.playerId !== player.id || entry.shared) return;
        entry.shared = true;
        pushSystemChat(
          room,
          `نشر ${player.name} إفادة ${entry.suspectName}: "${entry.answer}"`,
          'pin'
        );
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'round:ready_advance') {
        if (room.phase !== 'INVESTIGATION') return;
        player.ready = !player.ready;
        const playerList = Array.from(room.players.values());
        if (areAllActivePlayersReady(playerList)) {
          const transition = getNextRoundTransition(room.round, MAX_ROUNDS);
          room.phase = transition.nextPhase;
          room.round = transition.nextRound;
          for (const p of playerList) {
            p.ready = false;
            p.actionPoints = ACTION_POINTS_PER_ROUND;
          }
          if (transition.nextPhase === 'INVESTIGATION') {
            const twist = room.caseSecret?.twists.find(
              (t) => t.round === transition.nextRound
            );
            pushSystemChat(
              room,
              twist
                ? `الجولة ${transition.nextRound} — ${twist.title}: ${twist.description}`
                : `بدأت الجولة ${transition.nextRound} من التحقيق.`
            );
          } else {
            pushSystemChat(
              room,
              'انتهت جولات التحقيق الست! رغم بقاء خيوط غامضة وشكوك مفتوحة، حان وقت توجيه الاتهام النهائي وتحديد المشتبه به الأرجح والأداة والدافع.'
            );
          }
        }
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'chat:send') {
        const cleanText = event.text.trim().slice(0, 300);
        if (!cleanText) return;
        room.chat.push({
          id: createId('msg'),
          playerId: player.id,
          playerName: player.name,
          text: cleanText,
          type: 'chat',
          timestamp: Date.now(),
        });
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'game:accuse') {
        if (room.phase !== 'ACCUSATION' || !room.caseSecret) return;
        if (!event.culpritId || !event.weapon || !event.motive) {
          sendEvent(ws, {
            type: 'error',
            message: 'يرجى تحديد القاتل والأداة والدافع قبل تثبيت الاتهام.',
          });
          return;
        }

        room.accusations.set(player.id, {
          playerId: player.id,
          culpritId: event.culpritId,
          weapon: event.weapon,
          motive: event.motive,
        });
        player.hasAccused = true;
        pushSystemChat(room, `ثبّت ${player.name} اتهامه النهائي.`);

        const activePlayers = Array.from(room.players.values()).filter(
          (p) => p.connected
        );
        const allAccused =
          activePlayers.length > 0 && activePlayers.every((p) => p.hasAccused);

        if (allAccused) {
          room.resolution = buildResolutionSummary(
            room.caseSecret,
            Array.from(room.accusations.values()),
            Array.from(room.players.values())
          );
          room.phase = 'RESOLUTION';
        }
        broadcastRoomState(room);
        return;
      }

      if (event.type === 'game:play_again') {
        if (!player.isHost) {
          sendEvent(ws, {
            type: 'error',
            message: 'فقط منشئ الغرفة يمكنه بدء قضية جديدة.',
          });
          return;
        }
        const playerList = Array.from(room.players.values());
        if (!canStartGame(playerList, room.isGenerating)) {
          sendEvent(ws, {
            type: 'error',
            message: 'يلزم وجود من 2 إلى 4 محققين متصلين لبدء قضية جديدة.',
          });
          return;
        }
        await startOrRestartCase(room);
        return;
      }
    });

    ws.on('close', () => {
      if (!boundRoomCode || !boundPlayerId) return;
      const room = rooms.get(boundRoomCode);
      if (!room) return;
      const player = room.players.get(boundPlayerId);
      if (!player) return;

      player.connected = false;
      player.ws = null;
      reassignHostIfNeeded(room);

      // In Lobby, remove disconnected player cleanly so slot opens up
      if (room.phase === 'LOBBY') {
        room.players.delete(boundPlayerId);
        reassignHostIfNeeded(room);
      }

      const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && room.phase === 'LOBBY') {
        rooms.delete(boundRoomCode);
        return;
      }

      pushSystemChat(room, `غادر المحقق ${player.name} الاتصال.`);
      broadcastRoomState(room);
    });
  });

  // Periodically prune idle rooms older than 30 minutes with no connected players
  setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && room.lastActivityAt < cutoff) {
        rooms.delete(code);
      }
    }
  }, 60 * 1000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
