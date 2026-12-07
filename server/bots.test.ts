import test from 'node:test';
import assert from 'node:assert/strict';
import { botDeduction, decideBotAction, type BotView } from './bots';
import { generateProceduralCase } from './proceduralEngine';
import { projectCaseForPlayer } from '../src/game/rules';
import type { PlayerInfo } from '../src/shared/types';

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function botPlayer(): PlayerInfo {
  return {
    id: 'bot-1',
    name: 'المحقق الآلي ناصر',
    role: 'forensic',
    roleTitle: 'خبير الأدلة الجنائية',
    isHost: false,
    connected: true,
    actionPoints: 2,
    ready: false,
    hasAccused: false,
    isBot: true,
    caseScore: 0,
    totalScore: 0,
    rolePerkUsed: false,
  };
}

function viewFor(seed: number, shareAll: boolean): { view: BotView; culpritId: string } {
  const secret = generateProceduralCase('manor', new Set(), seededRandom(seed), 'classic');
  const clueStates = new Map(
    secret.clues.map((c) => [
      c.id,
      {
        discoveredById: shareAll ? 'bot-1' : null,
        discoveredByName: shareAll ? 'المحقق الآلي ناصر' : null,
        shared: shareAll,
        viewedBy: [],
      },
    ])
  );
  const caseData = projectCaseForPlayer(secret, clueStates, 'bot-1', 6, 'forensic');
  return {
    culpritId: secret.culpritId,
    view: {
      phase: 'ACCUSATION',
      round: 6,
      caseData,
      interrogations: [],
      me: botPlayer(),
      interrogatedThisRound: new Set(),
      chattedThisRound: false,
    },
  };
}

test('bot deduction identifies the culprit from shared evidence on relaxed difficulty', () => {
  let correct = 0;
  const total = 10;
  for (let seed = 1; seed <= total; seed++) {
    const { view, culpritId } = viewFor(seed * 31337, true);
    const deduction = botDeduction(view, 'relaxed', seededRandom(seed));
    if (deduction.culpritId === culpritId) correct++;
    assert.ok(view.caseData.candidateWeapons.includes(deduction.weapon));
    assert.ok(view.caseData.candidateMotives.includes(deduction.motive));
  }
  assert.equal(correct >= 8, true, `expected >=8/${total} correct, got ${correct}`);
});

test('bot deduction stays accurate across difficulties with full evidence', () => {
  const thresholds = { relaxed: 0.95, classic: 0.9, hard: 0.7 } as const;
  for (const difficulty of ['relaxed', 'classic', 'hard'] as const) {
    let correct = 0;
    const total = 40;
    for (let seed = 1; seed <= total; seed++) {
      const { view, culpritId } = viewFor(seed * 104729, true);
      const deduction = botDeduction(view, difficulty, seededRandom(seed * 7));
      if (deduction.culpritId === culpritId) correct++;
    }
    assert.equal(
      correct / total >= thresholds[difficulty],
      true,
      `${difficulty}: expected >=${thresholds[difficulty] * 100}% correct, got ${correct}/${total}`
    );
  }
});

test('bot actions: ready in briefing, inspect during investigation, accuse at accusation', () => {
  const { view } = viewFor(42, false);
  const briefing = decideBotAction({ ...view, phase: 'BRIEFING' }, 'classic', seededRandom(1));
  assert.equal(briefing.kind, 'ready');

  const investigation = decideBotAction({ ...view, phase: 'INVESTIGATION' }, 'classic', seededRandom(2));
  assert.equal(investigation.kind, 'inspect');

  const accusation = decideBotAction(view, 'classic', seededRandom(3));
  assert.equal(accusation.kind, 'accuse');
});

test('bot shares its own discovered clue before spending more action points', () => {
  const { view } = viewFor(7, false);
  const firstClue = view.caseData.clues[0];
  firstClue.discoveredById = 'bot-1';
  firstClue.shared = false;
  firstClue.detail = 'تفصيل مكتشف';
  const action = decideBotAction(
    { ...view, phase: 'INVESTIGATION', round: 1 },
    'relaxed',
    () => 0
  );
  assert.equal(action.kind, 'share_clue');
});
