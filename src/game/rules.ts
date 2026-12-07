import type {
  AccusationSubmission,
  CasePublic,
  CaseSecret,
  CaseTheme,
  CluePublic,
  DetectiveRole,
  GameDifficulty,
  GamePhase,
  PlayerAward,
  PlayerInfo,
  PlayerResult,
  ResolutionSummary,
  ScoreBreakdown,
  SettingKey,
  TimelineEntry,
} from '../shared/types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const MAX_ROUNDS = 6;
export const ACTION_POINTS_PER_ROUND = 2;

export interface DifficultyConfig {
  label: string;
  actionPoints: number;
  briefingMs: number;
  roundMs: number;
  accusationMs: number;
  /** Probability mass of random noise in bot deductions (0 = sharp, higher = sloppier). */
  botNoise: number;
  /** How eagerly bots share what they find (0..1). */
  botShareChance: number;
}

export const DIFFICULTY_CONFIG: Record<GameDifficulty, DifficultyConfig> = {
  relaxed: {
    label: 'هادئة',
    actionPoints: 3,
    briefingMs: 120_000,
    roundMs: 240_000,
    accusationMs: 180_000,
    botNoise: 0,
    botShareChance: 1,
  },
  classic: {
    label: 'كلاسيكية',
    actionPoints: 2,
    briefingMs: 90_000,
    roundMs: 180_000,
    accusationMs: 120_000,
    botNoise: 0.12,
    botShareChance: 0.9,
  },
  hard: {
    label: 'صعبة',
    actionPoints: 2,
    briefingMs: 60_000,
    roundMs: 120_000,
    accusationMs: 90_000,
    botNoise: 0.3,
    botShareChance: 0.65,
  },
};

export const POINTS = {
  discovery: 10,
  privateView: 3,
  shareClue: 6,
  interrogate: 3,
  interrogateCap: 6,
  shareInterrogation: 4,
  speedBonusMax: 15,
} as const;

export interface CaseStats {
  discoveries: number;
  privateViews: number;
  shares: number;
  interrogations: number;
  interrogationShares: number;
}

export function emptyCaseStats(): CaseStats {
  return { discoveries: 0, privateViews: 0, shares: 0, interrogations: 0, interrogationShares: 0 };
}

export function investigationPoints(stats: CaseStats): ScoreBreakdown {
  return {
    discovery: stats.discoveries * POINTS.discovery + stats.privateViews * POINTS.privateView,
    sharing: stats.shares * POINTS.shareClue + stats.interrogationShares * POINTS.shareInterrogation,
    interrogation: Math.min(stats.interrogations, POINTS.interrogateCap) * POINTS.interrogate,
    accusation: 0,
    speed: 0,
  };
}

export const DETECTIVE_ROLES: ReadonlyArray<{ role: DetectiveRole; title: string }> = [
  { role: 'lead', title: 'المحقق الرئيسي' },
  { role: 'forensic', title: 'الطبيب الشرعي' },
  { role: 'analyst', title: 'محلل الأدلة والبيانات' },
  { role: 'interrogator', title: 'خبير الاستجواب' },
];

export function sanitizePlayerName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export function sanitizeChatText(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 300);
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function generateRoomCode(randomFn?: () => number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  if (randomFn) {
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(randomFn() * chars.length)];
    }
    return code;
  }
  // Cryptographically random by default (room codes are join credentials).
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

const ALL_SETTINGS: SettingKey[] = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'];

export function resolveSettingKey(
  theme: CaseTheme,
  randomFn: () => number = Math.random
): SettingKey {
  if (theme !== 'random' && ALL_SETTINGS.includes(theme)) {
    return theme;
  }
  return ALL_SETTINGS[Math.floor(randomFn() * ALL_SETTINGS.length)];
}

export function assignDetectiveRole(playerIndex: number): {
  role: DetectiveRole;
  roleTitle: string;
} {
  const entry = DETECTIVE_ROLES[playerIndex % DETECTIVE_ROLES.length];
  return { role: entry.role, roleTitle: entry.title };
}

export function validateRoomJoin(params: {
  playerCount: number;
  phase: GamePhase;
  playerName: string;
  existingNames: string[];
}): { ok: true; cleanName: string } | { ok: false; reason: string } {
  const cleanName = sanitizePlayerName(params.playerName);
  if (cleanName.length < 2) {
    return { ok: false, reason: 'يرجى إدخال اسم محقق لا يقل عن حرفين.' };
  }
  if (params.phase !== 'LOBBY') {
    return { ok: false, reason: 'التحقيق قد بدأ بالفعل في هذه الغرفة.' };
  }
  if (params.playerCount >= MAX_PLAYERS) {
    return { ok: false, reason: 'الغرفة مكتملة (الحد الأقصى 4 محققين).' };
  }
  const duplicate = params.existingNames.some(
    (name) => name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, reason: 'يوجد محقق آخر بنفس الاسم داخل الغرفة.' };
  }
  return { ok: true, cleanName };
}

export function canStartGame(
  players: ReadonlyArray<PlayerInfo>,
  isGenerating: boolean,
  botsEnabled = false
): boolean {
  if (isGenerating) return false;
  const activePlayers = players.filter((p) => p.connected);
  if (activePlayers.length > MAX_PLAYERS) return false;
  if (botsEnabled) {
    // One connected human is enough: bots fill the remaining seats.
    return activePlayers.some((p) => !p.isBot);
  }
  return activePlayers.length >= MIN_PLAYERS;
}

export function validateAccusationValues(
  submission: Pick<AccusationSubmission, 'culpritId' | 'weapon' | 'motive'>,
  caseSecret: Pick<CaseSecret, 'suspects' | 'candidateWeapons' | 'candidateMotives'>
): { ok: true } | { ok: false; reason: string } {
  if (!caseSecret.suspects.some((s) => s.id === submission.culpritId)) {
    return { ok: false, reason: 'المشتبه به المحدد غير موجود في ملف القضية.' };
  }
  if (!caseSecret.candidateWeapons.includes(submission.weapon)) {
    return { ok: false, reason: 'أداة الجريمة المحددة ليست ضمن الأدوات المرشحة.' };
  }
  if (!caseSecret.candidateMotives.includes(submission.motive)) {
    return { ok: false, reason: 'الدافع المحدد ليس ضمن الدوافع المرشحة.' };
  }
  return { ok: true };
}

export function canInspectClue(params: {
  player: PlayerInfo;
  clue: { roundAvailable: number; discoveredById: string | null; viewedByViewer?: boolean };
  currentRound: number;
  phase: GamePhase;
}): { ok: true } | { ok: false; reason: string } {
  if (params.phase !== 'INVESTIGATION') {
    return { ok: false, reason: 'فحص الأدلة متاح فقط أثناء مرحلة التحقيق.' };
  }
  if (params.clue.roundAvailable > params.currentRound) {
    return { ok: false, reason: 'هذا الدليل غير متاح في الجولة الحالية.' };
  }
  if (params.clue.discoveredById === params.player.id || params.clue.viewedByViewer) {
    return { ok: false, reason: 'لقد قرأت تفاصيل هذا الدليل بالفعل.' };
  }
  if (params.player.actionPoints < 1) {
    return { ok: false, reason: 'نفدت نقاط التحقيق لديك في هذه الجولة.' };
  }
  return { ok: true };
}

export function getNextRoundTransition(
  currentRound: number,
  maxRounds: number = MAX_ROUNDS
): { nextPhase: 'INVESTIGATION' | 'ACCUSATION'; nextRound: number } {
  if (currentRound < maxRounds) {
    return { nextPhase: 'INVESTIGATION', nextRound: currentRound + 1 };
  }
  return { nextPhase: 'ACCUSATION', nextRound: currentRound };
}

export function areAllActivePlayersReady(players: ReadonlyArray<PlayerInfo>): boolean {
  const connected = players.filter((p) => p.connected);
  return connected.length > 0 && connected.every((p) => p.ready);
}

export function areAllActivePlayersAccused(players: ReadonlyArray<PlayerInfo>): boolean {
  const connected = players.filter((p) => p.connected);
  return connected.length > 0 && connected.every((p) => p.hasAccused);
}

export interface ClueRuntimeView {
  discoveredById: string | null;
  discoveredByName: string | null;
  shared: boolean;
  viewedBy?: ReadonlyArray<string>;
}

export function projectCaseForPlayer(
  caseSecret: CaseSecret,
  clueStates: Map<string, ClueRuntimeView>,
  viewerPlayerId: string,
  currentRound: number,
  viewerRole?: DetectiveRole
): CasePublic {
  const clues: CluePublic[] = caseSecret.clues.map((clue) => {
    const state = clueStates.get(clue.id) ?? {
      discoveredById: null,
      discoveredByName: null,
      shared: false,
      viewedBy: [],
    };
    const viewedByMe = (state.viewedBy ?? []).includes(viewerPlayerId);
    if (clue.roundAvailable > currentRound) {
      // Future clues are placeholders only: no real titles, hints, or details leak.
      return {
        id: clue.id,
        title: 'دليل لم يُكشف بعد',
        category: clue.category,
        locationHint: 'سيظهر في جولة لاحقة',
        roundAvailable: clue.roundAvailable,
        discoveredById: null,
        discoveredByName: null,
        shared: false,
        detail: null,
        summary: null,
        locked: true,
        viewedByMe: false,
      };
    }
    const canViewDetail = state.shared || state.discoveredById === viewerPlayerId || viewedByMe;
    return {
      id: clue.id,
      title: clue.title,
      category: clue.category,
      locationHint: clue.locationHint,
      roundAvailable: clue.roundAvailable,
      discoveredById: state.discoveredById,
      discoveredByName: state.discoveredByName,
      shared: state.shared,
      detail: canViewDetail ? clue.detail : null,
      summary: canViewDetail ? clue.summary : null,
      locked: false,
      viewedByMe,
    };
  });

  const analystHints: string[] = [];
  if (viewerRole === 'analyst') {
    for (const clue of clues) {
      if (!clue.shared || !clue.detail) continue;
      for (const suspect of caseSecret.suspects) {
        if (clue.detail.includes(suspect.name)) {
          analystHints.push(
            `قارن إفادة ${suspect.name} («${suspect.alibi}») مع الدليل «${clue.title}» وابحث عن أي تناقض زمني.`
          );
        }
      }
    }
  }

  return {
    caseNumber: caseSecret.caseNumber,
    title: caseSecret.title,
    settingKey: caseSecret.settingKey,
    settingDescription: caseSecret.settingDescription,
    victimName: caseSecret.victimName,
    victimTitle: caseSecret.victimTitle,
    timeOfDeath: caseSecret.timeOfDeath,
    causeOfDeath: caseSecret.causeOfDeath,
    openingSummary: caseSecret.openingSummary,
    suspects: caseSecret.suspects.map((s) => ({
      id: s.id,
      name: s.name,
      title: s.title,
      age: s.age,
      relationToVictim: s.relationToVictim,
      alibi: s.alibi,
      demeanor: s.demeanor,
      avatarVariant: s.avatarVariant,
      suggestedQuestions: s.suggestedQuestions,
    })),
    clues,
    candidateWeapons: caseSecret.candidateWeapons,
    candidateMotives: caseSecret.candidateMotives,
    activeTwists: caseSecret.twists.filter((t) => t.round <= currentRound),
    analystHints: Array.from(new Set(analystHints)).slice(0, 6),
  };
}

export function evaluateAccusation(
  submission: AccusationSubmission,
  caseSecret: Pick<CaseSecret, 'culpritId' | 'trueWeapon' | 'trueMotive'>
): {
  culpritCorrect: boolean;
  weaponCorrect: boolean;
  motiveCorrect: boolean;
  score: number;
} {
  const culpritCorrect = submission.culpritId === caseSecret.culpritId;
  const weaponCorrect = submission.weapon === caseSecret.trueWeapon;
  const motiveCorrect = submission.motive === caseSecret.trueMotive;

  // Culprit identification is worth 60 points, weapon 20, motive 20 (total 100)
  const score =
    (culpritCorrect ? 60 : 0) +
    (weaponCorrect ? 20 : 0) +
    (motiveCorrect ? 20 : 0);

  return { culpritCorrect, weaponCorrect, motiveCorrect, score };
}

export function buildResolutionSummary(
  caseSecret: CaseSecret,
  submissions: AccusationSubmission[],
  players: ReadonlyArray<PlayerInfo>,
  statsByPlayer: ReadonlyMap<string, CaseStats> = new Map(),
  accusationPhaseMs = 0
): ResolutionSummary {
  const culprit = caseSecret.suspects.find((s) => s.id === caseSecret.culpritId);
  const playerResults: PlayerResult[] = submissions.map((acc) => {
    const player = players.find((p) => p.id === acc.playerId);
    const evalResult = evaluateAccusation(acc, caseSecret);
    const stats = statsByPlayer.get(acc.playerId) ?? emptyCaseStats();
    const breakdown = investigationPoints(stats);
    breakdown.accusation = evalResult.score;
    breakdown.speed =
      evalResult.culpritCorrect && acc.timeLeftMs != null && accusationPhaseMs > 0
        ? Math.round(POINTS.speedBonusMax * Math.min(1, Math.max(0, acc.timeLeftMs / accusationPhaseMs)))
        : 0;
    const score =
      breakdown.discovery + breakdown.sharing + breakdown.interrogation + breakdown.accusation + breakdown.speed;
    return {
      playerId: acc.playerId,
      playerName: player?.name ?? 'محقق',
      isBot: player?.isBot ?? false,
      accusation: acc,
      culpritCorrect: evalResult.culpritCorrect,
      weaponCorrect: evalResult.weaponCorrect,
      motiveCorrect: evalResult.motiveCorrect,
      score,
      breakdown,
      totalScore: (player?.totalScore ?? 0) + score,
    };
  });

  const correctAccusers = playerResults.filter((r) => r.culpritCorrect).length;
  // Team wins if at least half of the detectives identified the true culprit
  const teamVictory =
    playerResults.length > 0 && correctAccusers >= Math.ceil(playerResults.length / 2);

  const awards: PlayerAward[] = [];
  const award = (
    title: string,
    pick: (r: PlayerResult, s: CaseStats) => number,
    reason: (r: PlayerResult, s: CaseStats) => string
  ) => {
    let best: PlayerResult | null = null;
    let bestValue = 0;
    for (const r of playerResults) {
      const v = pick(r, statsByPlayer.get(r.playerId) ?? emptyCaseStats());
      if (v > bestValue) {
        bestValue = v;
        best = r;
      }
    }
    if (best) {
      awards.push({
        playerId: best.playerId,
        playerName: best.playerName,
        title,
        reason: reason(best, statsByPlayer.get(best.playerId) ?? emptyCaseStats()),
      });
    }
  };
  award('عين الصقر', (_r, s) => s.discoveries, (_r, s) => `اكتشف ${s.discoveries} أدلة بنفسه`);
  award(
    'روح الفريق',
    (_r, s) => s.shares + s.interrogationShares,
    (_r, s) => `شارك ${s.shares + s.interrogationShares} من الأدلة والإفادات مع الفريق`
  );
  award('خبير الاستجواب', (_r, s) => s.interrogations, (_r, s) => `أجرى ${s.interrogations} استجوابات`);
  award(
    'الحكم الصائب',
    (r) => (r.culpritCorrect && r.weaponCorrect && r.motiveCorrect ? 1 : 0),
    () => 'حدّد القاتل والأداة والدافع بدقة كاملة'
  );
  const fastest = playerResults
    .filter((r) => r.culpritCorrect && r.accusation.submittedAt != null)
    .sort((a, b) => (a.accusation.submittedAt ?? 0) - (b.accusation.submittedAt ?? 0))[0];
  if (fastest) {
    awards.push({
      playerId: fastest.playerId,
      playerName: fastest.playerName,
      title: 'المحقق الأسرع',
      reason: 'كان أول من ثبّت اتهامًا صحيحًا ضد القاتل',
    });
  }
  award('قائد التحقيق', (r) => r.score, (r) => `جمع أعلى نقاط في القضية (${r.score} نقطة)`);

  const timeline: TimelineEntry[] = [
    ...[...caseSecret.twists]
      .sort((a, b) => a.round - b.round)
      .map((t) => ({ round: t.round, title: t.title, description: t.description })),
    { round: MAX_ROUNDS + 1, title: 'كشف الحقيقة', description: caseSecret.fullSolution },
  ];

  return {
    culpritId: caseSecret.culpritId,
    culpritName: culprit?.name ?? 'غير معروف',
    trueWeapon: caseSecret.trueWeapon,
    trueMotive: caseSecret.trueMotive,
    fullSolution: caseSecret.fullSolution,
    unresolvedDoubt: caseSecret.unresolvedDoubt,
    teamVictory,
    correctAccusers,
    playerResults,
    awards,
    timeline,
  };
}
