import type {
  AccusationSubmission,
  CasePublic,
  CaseSecret,
  CaseTheme,
  CluePublic,
  DetectiveRole,
  GamePhase,
  PlayerInfo,
  PlayerResult,
  ResolutionSummary,
  SettingKey,
} from '../shared/types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const MAX_ROUNDS = 6;
export const ACTION_POINTS_PER_ROUND = 2;

export const DETECTIVE_ROLES: ReadonlyArray<{ role: DetectiveRole; title: string }> = [
  { role: 'lead', title: 'المحقق الرئيسي' },
  { role: 'forensic', title: 'الطبيب الشرعي' },
  { role: 'analyst', title: 'محلل الأدلة والبيانات' },
  { role: 'interrogator', title: 'خبير الاستجواب' },
];

export function sanitizePlayerName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 24);
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function generateRoomCode(randomFn: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(randomFn() * chars.length)];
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

export function canStartGame(players: ReadonlyArray<PlayerInfo>, isGenerating: boolean): boolean {
  if (isGenerating) return false;
  const activePlayers = players.filter((p) => p.connected);
  return activePlayers.length >= MIN_PLAYERS && activePlayers.length <= MAX_PLAYERS;
}

export function canInspectClue(params: {
  player: PlayerInfo;
  clue: { roundAvailable: number; discoveredById: string | null };
  currentRound: number;
  phase: GamePhase;
}): { ok: true } | { ok: false; reason: string } {
  if (params.phase !== 'INVESTIGATION') {
    return { ok: false, reason: 'فحص الأدلة متاح فقط أثناء مرحلة التحقيق.' };
  }
  if (params.clue.discoveredById !== null) {
    return { ok: false, reason: 'تم فحص هذا الدليل بالفعل.' };
  }
  if (params.clue.roundAvailable > params.currentRound) {
    return { ok: false, reason: 'هذا الدليل غير متاح في الجولة الحالية.' };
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

export function projectCaseForPlayer(
  caseSecret: CaseSecret,
  clueStates: Map<string, { discoveredById: string | null; discoveredByName: string | null; shared: boolean }>,
  viewerPlayerId: string,
  currentRound: number
): CasePublic {
  const clues: CluePublic[] = caseSecret.clues.map((clue) => {
    const state = clueStates.get(clue.id) ?? {
      discoveredById: null,
      discoveredByName: null,
      shared: false,
    };
    const canViewDetail = state.shared || state.discoveredById === viewerPlayerId;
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
    };
  });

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
  players: ReadonlyArray<PlayerInfo>
): ResolutionSummary {
  const culprit = caseSecret.suspects.find((s) => s.id === caseSecret.culpritId);
  const playerResults: PlayerResult[] = submissions.map((acc) => {
    const player = players.find((p) => p.id === acc.playerId);
    const evalResult = evaluateAccusation(acc, caseSecret);
    return {
      playerId: acc.playerId,
      playerName: player?.name ?? 'محقق',
      accusation: acc,
      ...evalResult,
    };
  });

  const correctAccusers = playerResults.filter((r) => r.culpritCorrect).length;
  // Team wins if at least half of accusing detectives identified the true culprit
  const teamVictory =
    playerResults.length > 0 && correctAccusers >= Math.ceil(playerResults.length / 2);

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
  };
}
