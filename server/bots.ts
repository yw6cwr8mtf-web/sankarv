import type {
  CasePublic,
  DetectiveRole,
  GameDifficulty,
  InterrogationLogEntry,
  PlayerInfo,
} from '../src/shared/types';
import { DIFFICULTY_CONFIG } from '../src/game/rules';

/**
 * Bot detective decision logic. Bots only ever see what a human player in
 * their seat could see: the public case projection for their own seat
 * (their discoveries, shared clues, shared interrogations) plus public
 * suspect information. They never read the secret case solution.
 */

export const BOT_NAMES = ['المحقق الآلي ناصر', 'المحققة الآلية ريم', 'المحقق الآلي سامي'];

export type BotAction =
  | { kind: 'ready' }
  | { kind: 'inspect'; clueId: string }
  | { kind: 'share_clue'; clueId: string }
  | { kind: 'interrogate'; suspectId: string; presetIndex: number }
  | { kind: 'share_interrogation'; entryId: string }
  | { kind: 'chat'; text: string }
  | { kind: 'accuse'; culpritId: string; weapon: string; motive: string }
  | { kind: 'wait' };

export interface BotView {
  phase: 'BRIEFING' | 'INVESTIGATION' | 'ACCUSATION';
  round: number;
  caseData: CasePublic;
  interrogations: InterrogationLogEntry[];
  me: PlayerInfo;
  /** Suspect ids this bot already interrogated this round. */
  interrogatedThisRound: ReadonlySet<string>;
  /** Whether this bot already sent its optional team chat this round. */
  chattedThisRound: boolean;
}

const ROLE_CATEGORY: Record<DetectiveRole, string | null> = {
  forensic: 'forensic',
  analyst: 'records',
  interrogator: null,
  lead: null,
};

const BOT_CHAT_LINES = [
  'شاركت ما وجدته مع الفريق، راجعوا لوحة الأدلة.',
  'انتبهوا لتناقضات حجج الغياب في الأدلة المشتركة.',
  'أقارن الآن بين الأدلة المشتركة وإفادات المشتبه بهم.',
  'لا تتسرعوا في الحكم، اجمعوا الأدلة أولًا.',
];

export function decideBotAction(view: BotView, difficulty: GameDifficulty, randomFn: () => number): BotAction {
  const config = DIFFICULTY_CONFIG[difficulty];
  const { me, caseData } = view;

  if (view.phase === 'BRIEFING') {
    return me.ready ? { kind: 'wait' } : { kind: 'ready' };
  }

  if (view.phase === 'ACCUSATION') {
    if (me.hasAccused) return { kind: 'wait' };
    return { kind: 'accuse', ...botDeduction(view, difficulty, randomFn) };
  }

  // INVESTIGATION
  if (me.ready) return { kind: 'wait' };

  // 1) Share an unshared clue we discovered.
  const ownUnshared = caseData.clues.find((c) => c.discoveredById === me.id && !c.shared);
  if (ownUnshared && randomFn() < config.botShareChance) {
    return { kind: 'share_clue', clueId: ownUnshared.id };
  }

  // 2) Share an unshared interrogation we conducted.
  const ownInterrogation = view.interrogations.find((e) => e.playerId === me.id && !e.shared);
  if (ownInterrogation && randomFn() < config.botShareChance) {
    return { kind: 'share_interrogation', entryId: ownInterrogation.id };
  }

  if (me.actionPoints > 0) {
    // 3) Inspect an undiscovered clue available this round (prefer role category).
    const available = caseData.clues.filter((c) => !c.locked && c.discoveredById === null);
    if (available.length > 0) {
      const preferred = ROLE_CATEGORY[me.role];
      const pick =
        available.find((c) => c.category === preferred) ??
        available[Math.floor(randomFn() * available.length)];
      return { kind: 'inspect', clueId: pick.id };
    }

    // 4) Interrogate a suspect not yet questioned this round (preset questions only).
    const suspectsLeft = caseData.suspects.filter((s) => !view.interrogatedThisRound.has(s.id));
    if (suspectsLeft.length > 0) {
      const suspect = suspectsLeft[Math.floor(randomFn() * suspectsLeft.length)];
      return {
        kind: 'interrogate',
        suspectId: suspect.id,
        presetIndex: Math.floor(randomFn() * Math.max(1, suspect.suggestedQuestions.length)),
      };
    }

    // 5) Privately read a teammate's discovered clue we have not seen.
    const readable = caseData.clues.find(
      (c) => !c.locked && c.discoveredById !== null && c.discoveredById !== me.id && !c.viewedByMe && !c.shared
    );
    if (readable) return { kind: 'inspect', clueId: readable.id };
  }

  // 6) Occasional team chat, then ready up.
  if (!view.chattedThisRound && randomFn() < 0.35) {
    return { kind: 'chat', text: BOT_CHAT_LINES[Math.floor(randomFn() * BOT_CHAT_LINES.length)] };
  }
  return { kind: 'ready' };
}

/**
 * Evidence-based deduction from visible information only: counts suspect,
 * weapon, and motive mentions across clue details and interrogation answers
 * the bot can legitimately see, weighted toward later rounds, with
 * difficulty-based noise.
 */
export function botDeduction(
  view: BotView,
  difficulty: GameDifficulty,
  randomFn: () => number
): { culpritId: string; weapon: string; motive: string } {
  const config = DIFFICULTY_CONFIG[difficulty];
  const { caseData, me } = view;

  const visibleTexts: Array<{ text: string; weight: number }> = [];
  for (const clue of caseData.clues) {
    if (clue.detail) {
      visibleTexts.push({ text: clue.detail, weight: 1 + clue.roundAvailable * 0.35 });
    }
  }
  for (const entry of view.interrogations) {
    if (entry.shared || entry.playerId === me.id) {
      visibleTexts.push({ text: entry.answer, weight: 0.8 });
    }
  }

  // Suspect scoring reads the evidence, not just name frequency: a suspect
  // named in a clearing statement loses suspicion, while one named with a
  // contradiction or exclusive opportunity gains it. Plain mention counting
  // would perversely reward innocents for being exonerated on the record.
  const CLEARING_MARKERS = [
    'يستبعد', 'استبعاد', 'براءة', 'يبرئ', 'برّئ', 'بعيدًا عن', 'بعيدا عن',
    'ثبت وجود', 'أكدت الكاميرا', 'سجل الدخول يثبت', 'شهادة مؤكدة', 'مستحيل', 'لا يمكن',
  ];
  const INCRIMINATING_MARKERS = [
    'تناقض', 'ثغرة', 'كذب', 'يناقض', 'الفرصة كاملة', 'وحده دون', 'حاول حذف', 'انتبهوا جيداً إلى',
  ];

  const scoreSuspect = (name: string): number => {
    let total = 0;
    for (const { text, weight } of visibleTexts) {
      if (!text.includes(name)) continue;
      if (CLEARING_MARKERS.some((m) => text.includes(m))) total -= weight * 1.6;
      else if (INCRIMINATING_MARKERS.some((m) => text.includes(m))) total += weight * 1.8;
      else total += weight;
    }
    // Difficulty noise: harder games make bots guessier.
    total += (randomFn() - 0.5) * 2 * config.botNoise * 4;
    return total;
  };

  const score = (needle: string): number => {
    let total = 0;
    for (const { text, weight } of visibleTexts) {
      if (!text.includes(needle)) continue;
      // A weapon exposed as a decoy loses suspicion instead of gaining it.
      total += text.includes('تمويه') ? -weight : weight;
    }
    // Difficulty noise: harder games make bots guessier.
    total += (randomFn() - 0.5) * 2 * config.botNoise * 4;
    return total;
  };

  const bestSuspect = [...caseData.suspects].sort((a, b) => scoreSuspect(b.name) - scoreSuspect(a.name))[0];
  const bestWeapon = [...caseData.candidateWeapons].sort((a, b) => score(b) - score(a))[0];
  const bestMotive = [...caseData.candidateMotives].sort((a, b) => score(b) - score(a))[0];

  return {
    culpritId: bestSuspect?.id ?? caseData.suspects[0]?.id ?? '',
    weapon: bestWeapon ?? caseData.candidateWeapons[0] ?? '',
    motive: bestMotive ?? caseData.candidateMotives[0] ?? '',
  };
}
