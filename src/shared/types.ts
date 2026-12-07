export type CaseTheme = 'random' | 'manor' | 'train' | 'yacht' | 'museum' | 'hotel' | 'observatory';

export type CaseEngine = 'ai' | 'fast';

export type SettingKey = 'manor' | 'train' | 'yacht' | 'museum' | 'hotel' | 'observatory';

export type GamePhase =
  | 'LOBBY'
  | 'BRIEFING'
  | 'INVESTIGATION'
  | 'ACCUSATION'
  | 'RESOLUTION';

export type DetectiveRole = 'lead' | 'forensic' | 'analyst' | 'interrogator';

export type GameDifficulty = 'relaxed' | 'classic' | 'hard';

export interface PlayerInfo {
  id: string;
  name: string;
  role: DetectiveRole;
  roleTitle: string;
  isHost: boolean;
  connected: boolean;
  actionPoints: number;
  ready: boolean;
  hasAccused: boolean;
  /** True for server-controlled bot detectives. Bots are always labelled in the UI. */
  isBot: boolean;
  /** Points earned in the current case (neutral investigation actions + accusation at resolution). */
  caseScore: number;
  /** Cumulative points across every case played in this room session. */
  totalScore: number;
  /** Whether this player's once-per-round (or once-per-case for lead) role perk is spent. */
  rolePerkUsed: boolean;
}

export type ClueCategory = 'scene' | 'forensic' | 'records';

export interface SuspectPublic {
  id: string;
  name: string;
  title: string;
  age: number;
  relationToVictim: string;
  alibi: string;
  demeanor: string;
  avatarVariant: number;
  suggestedQuestions: string[];
}

export interface SuspectSecret extends SuspectPublic {
  secret: string;
  motive: string;
  isCulprit: boolean;
  presetAnswers: string[];
}

export interface CluePublic {
  id: string;
  title: string;
  category: ClueCategory;
  locationHint: string;
  roundAvailable: number;
  discoveredById: string | null;
  discoveredByName: string | null;
  shared: boolean;
  detail: string | null;
  /** One-line caption for the scene board; only present when the detail is visible. */
  summary: string | null;
  /** True when this clue belongs to a future round; title/hint are generic placeholders. */
  locked: boolean;
  /** True when the viewing player has privately read this clue's detail. */
  viewedByMe: boolean;
}

export interface ClueSecret {
  id: string;
  title: string;
  category: ClueCategory;
  locationHint: string;
  roundAvailable: number;
  detail: string;
  /** Short caption shown on the visual scene board; full text stays in detail. */
  summary: string;
}

export interface TwistEvent {
  round: number;
  title: string;
  description: string;
}

export interface InterrogationLogEntry {
  id: string;
  suspectId: string;
  suspectName: string;
  playerId: string;
  playerName: string;
  question: string;
  answer: string;
  shared: boolean;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  type: 'chat' | 'system' | 'pin';
  timestamp: number;
}

export interface AccusationSubmission {
  playerId: string;
  culpritId: string;
  weapon: string;
  motive: string;
  /** Server timestamp of submission (used for the speed bonus). */
  submittedAt?: number;
  /** Milliseconds left on the accusation timer when submitted. */
  timeLeftMs?: number;
}

export interface CasePublic {
  caseNumber: string;
  title: string;
  settingKey: SettingKey;
  settingDescription: string;
  victimName: string;
  victimTitle: string;
  timeOfDeath: string;
  causeOfDeath: string;
  openingSummary: string;
  suspects: SuspectPublic[];
  clues: CluePublic[];
  candidateWeapons: string[];
  candidateMotives: string[];
  activeTwists: TwistEvent[];
  /** Contradiction hints visible only to the analyst role (derived from shared evidence). */
  analystHints: string[];
}

export interface CaseSecret {
  caseNumber: string;
  title: string;
  settingKey: SettingKey;
  settingDescription: string;
  victimName: string;
  victimTitle: string;
  timeOfDeath: string;
  causeOfDeath: string;
  openingSummary: string;
  suspects: SuspectSecret[];
  clues: ClueSecret[];
  candidateWeapons: string[];
  candidateMotives: string[];
  twists: TwistEvent[];
  culpritId: string;
  trueWeapon: string;
  trueMotive: string;
  /** Internal motive family used for room-history anti-repeat signatures. */
  motiveType?: string;
  fullSolution: string;
  unresolvedDoubt: string;
}

export interface ScoreBreakdown {
  discovery: number;
  sharing: number;
  interrogation: number;
  accusation: number;
  speed: number;
}

export interface PlayerResult {
  playerId: string;
  playerName: string;
  isBot: boolean;
  accusation: AccusationSubmission;
  culpritCorrect: boolean;
  weaponCorrect: boolean;
  motiveCorrect: boolean;
  /** Total case score (investigation points + accusation + speed bonus). */
  score: number;
  breakdown: ScoreBreakdown;
  /** Cumulative room score after this case. */
  totalScore: number;
}

export interface PlayerAward {
  playerId: string;
  playerName: string;
  title: string;
  reason: string;
}

export interface TimelineEntry {
  round: number;
  title: string;
  description: string;
}

export interface ResolutionSummary {
  culpritId: string;
  culpritName: string;
  trueWeapon: string;
  trueMotive: string;
  fullSolution: string;
  unresolvedDoubt: string;
  teamVictory: boolean;
  correctAccusers: number;
  playerResults: PlayerResult[];
  awards: PlayerAward[];
  timeline: TimelineEntry[];
}

/**
 * Pending host decision after AI creative case generation failed at game
 * start or rematch. While set, the game does not start and the engine is
 * never switched automatically: the host must retry AI generation or
 * explicitly approve fast (procedural) search.
 */
export interface AiGenerationFailure {
  /** Short Arabic reason category (never raw provider errors or secrets). */
  message: string;
  /** Whether the host may retry AI generation (always true today). */
  canRetry: boolean;
  /** Whether the failed generation was for the first game or a rematch. */
  source: 'start' | 'rematch';
  /** How many AI generation attempts have failed in a row. */
  attempts: number;
}

export interface RoomPublicState {
  code: string;
  theme: CaseTheme;
  caseEngine: CaseEngine;
  difficulty: GameDifficulty;
  botsEnabled: boolean;
  phase: GamePhase;
  round: number;
  maxRounds: number;
  players: PlayerInfo[];
  caseData: CasePublic | null;
  interrogations: InterrogationLogEntry[];
  chat: ChatMessage[];
  resolution: ResolutionSummary | null;
  isGenerating: boolean;
  error: string | null;
  /** Non-blocking Arabic notice (e.g. the host approved fast search). */
  notice: string | null;
  /** Set while the room awaits the host's retry/approve decision after an AI generation failure. */
  aiFailure: AiGenerationFailure | null;
  /** Epoch ms when the current phase auto-advances; null when no timer runs. */
  phaseEndsAt: number | null;
  /** Full duration of the current phase timer in ms (for progress display). */
  phaseDurationMs: number;
}

export type ClientEvent =
  | { type: 'room:create'; playerName: string; theme?: CaseTheme }
  | { type: 'room:join'; roomCode: string; playerName: string }
  | { type: 'room:reconnect'; roomCode: string; playerId: string; reconnectToken: string }
  | { type: 'room:set_theme'; theme: CaseTheme }
  | { type: 'room:set_engine'; engine: CaseEngine }
  | { type: 'room:set_difficulty'; difficulty: GameDifficulty }
  | { type: 'room:set_bots'; enabled: boolean }
  | { type: 'game:start' }
  | { type: 'game:ready_investigate' }
  | { type: 'clue:inspect'; clueId: string }
  | { type: 'clue:share'; clueId: string }
  | { type: 'suspect:interrogate'; suspectId: string; question: string; presetIndex?: number }
  | { type: 'interrogation:share'; entryId: string }
  | { type: 'round:ready_advance' }
  | { type: 'game:force_advance' }
  | { type: 'game:extend_time' }
  | { type: 'chat:send'; text: string }
  | { type: 'game:accuse'; culpritId: string; weapon: string; motive: string }
  | { type: 'game:play_again' }
  | { type: 'game:retry_ai_generation' }
  | { type: 'game:approve_fast_search' };

export type ServerEvent =
  | {
      type: 'session:joined';
      roomCode: string;
      playerId: string;
      /** Secret seat token; only ever sent to the owning player, rotated on reconnect. */
      reconnectToken: string;
      state: RoomPublicState;
    }
  | { type: 'room:state'; state: RoomPublicState }
  | { type: 'error'; message: string };
