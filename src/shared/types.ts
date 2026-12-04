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
}

export interface ClueSecret {
  id: string;
  title: string;
  category: ClueCategory;
  locationHint: string;
  roundAvailable: number;
  detail: string;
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
  fullSolution: string;
  unresolvedDoubt: string;
}

export interface PlayerResult {
  playerId: string;
  playerName: string;
  accusation: AccusationSubmission;
  culpritCorrect: boolean;
  weaponCorrect: boolean;
  motiveCorrect: boolean;
  score: number;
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
}

export interface RoomPublicState {
  code: string;
  theme: CaseTheme;
  caseEngine: CaseEngine;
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
}

export type ClientEvent =
  | { type: 'room:create'; playerName: string; theme?: CaseTheme }
  | { type: 'room:join'; roomCode: string; playerName: string }
  | { type: 'room:reconnect'; roomCode: string; playerId: string }
  | { type: 'room:set_theme'; theme: CaseTheme }
  | { type: 'room:set_engine'; engine: CaseEngine }
  | { type: 'game:start' }
  | { type: 'game:ready_investigate' }
  | { type: 'clue:inspect'; clueId: string }
  | { type: 'clue:share'; clueId: string }
  | { type: 'suspect:interrogate'; suspectId: string; question: string; presetIndex?: number }
  | { type: 'interrogation:share'; entryId: string }
  | { type: 'round:ready_advance' }
  | { type: 'chat:send'; text: string }
  | { type: 'game:accuse'; culpritId: string; weapon: string; motive: string }
  | { type: 'game:play_again' };

export type ServerEvent =
  | { type: 'session:joined'; roomCode: string; playerId: string; state: RoomPublicState }
  | { type: 'room:state'; state: RoomPublicState }
  | { type: 'error'; message: string };
