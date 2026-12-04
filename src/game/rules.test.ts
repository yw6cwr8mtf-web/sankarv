import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignDetectiveRole,
  buildResolutionSummary,
  canInspectClue,
  canStartGame,
  evaluateAccusation,
  generateRoomCode,
  getNextRoundTransition,
  normalizeRoomCode,
  projectCaseForPlayer,
  resolveSettingKey,
  sanitizePlayerName,
  validateRoomJoin,
} from './rules';
import type { CaseSecret, PlayerInfo } from '../shared/types';

function makePlayer(overrides: Partial<PlayerInfo> = {}): PlayerInfo {
  return {
    id: 'p1',
    name: 'طارق',
    role: 'lead',
    roleTitle: 'المحقق الرئيسي',
    isHost: true,
    connected: true,
    actionPoints: 2,
    ready: false,
    hasAccused: false,
    ...overrides,
  };
}

function makeSampleCase(): CaseSecret {
  return {
    caseNumber: 'CASE-101',
    title: 'لغز قصر الزمالك',
    settingKey: 'manor',
    settingDescription: 'قصر قديم مطل على النيل في ليلة عاصفة',
    victimName: 'سليمان باشا',
    victimTitle: 'جامع تحف ثري',
    timeOfDeath: '11:45 مساءً',
    causeOfDeath: 'تسمم بمادة نادرة',
    openingSummary: 'عُثر على الضحية داخل مكتبته الخاصة.',
    suspects: [
      {
        id: 's1',
        name: 'ليلى',
        title: 'أمينة المكتبة',
        age: 34,
        relationToVictim: 'مساعدة شخصية',
        alibi: 'كانت في الطابق العلوي',
        demeanor: 'متوترة',
        avatarVariant: 0,
        suggestedQuestions: ['أين كنتِ؟'],
        secret: 'تخفي ديوناً',
        motive: 'الابتزاز',
        isCulprit: false,
        presetAnswers: ['كنت أرتب الكتب.'],
      },
      {
        id: 's2',
        name: 'فريد',
        title: 'الشريك التجاري',
        age: 48,
        relationToVictim: 'شريك منذ 10 سنوات',
        alibi: 'كان في الحديقة',
        demeanor: 'هادئ',
        avatarVariant: 1,
        suggestedQuestions: ['ما سبب الخلاف؟'],
        secret: 'اختلس أموال الشركة',
        motive: 'تغطية الاختلاس',
        isCulprit: true,
        presetAnswers: ['لم أكن في المكتبة.'],
      },
    ],
    clues: [
      {
        id: 'c1',
        title: 'كأس مكسور',
        category: 'scene',
        locationHint: 'بجوار المكتب',
        roundAvailable: 1,
        detail: 'يحتوي على بقايا سم بطيء المفعول.',
      },
      {
        id: 'c2',
        title: 'دفتر حسابات',
        category: 'records',
        locationHint: 'الخزنة',
        roundAvailable: 2,
        detail: 'يثبت اختلاس فريد مبلغاً ضخماً.',
      },
    ],
    candidateWeapons: ['سم في الشاي', 'خنجر فضي', 'حبل حريري'],
    candidateMotives: ['تغطية الاختلاس', 'الانتقام العائلي', 'سرقة الميراث'],
    twists: [
      { round: 2, title: 'بلاغ مفاجئ', description: 'اكتُشف باب سري في المكتبة.' },
    ],
    culpritId: 's2',
    trueWeapon: 'سم في الشاي',
    trueMotive: 'تغطية الاختلاس',
    fullSolution: 'دس فريد السم في شاي الضحية قبل منتصف الليل لتغطية اختلاسه.',
    unresolvedDoubt: 'بقيت ورقة مفقودة من دفتر الحسابات تثير الشك حول احتمال وجود شريك ثانٍ.',
  };
}

test('sanitizePlayerName and normalizeRoomCode clean inputs properly', () => {
  assert.equal(sanitizePlayerName('   سارة   أحمد  '), 'سارة أحمد');
  assert.equal(normalizeRoomCode('ab-c123!'), 'ABC123');
  assert.equal(generateRoomCode(() => 0).length, 6);
});

test('validateRoomJoin enforces 2-4 player limit, lobby phase, and unique names', () => {
  const valid = validateRoomJoin({
    playerCount: 1,
    phase: 'LOBBY',
    playerName: 'كريم',
    existingNames: ['طارق'],
  });
  assert.equal(valid.ok, true);

  const full = validateRoomJoin({
    playerCount: 4,
    phase: 'LOBBY',
    playerName: 'ندى',
    existingNames: ['طارق', 'كريم', 'منى', 'علي'],
  });
  assert.equal(full.ok, false);

  const dup = validateRoomJoin({
    playerCount: 2,
    phase: 'LOBBY',
    playerName: 'طارق',
    existingNames: ['طارق', 'كريم'],
  });
  assert.equal(dup.ok, false);

  const started = validateRoomJoin({
    playerCount: 2,
    phase: 'INVESTIGATION',
    playerName: 'ندى',
    existingNames: ['طارق', 'كريم'],
  });
  assert.equal(started.ok, false);
});

test('canStartGame requires 2 to 4 connected players and non-generating state', () => {
  assert.equal(canStartGame([makePlayer({ id: 'p1' })], false), false);
  assert.equal(
    canStartGame([makePlayer({ id: 'p1' }), makePlayer({ id: 'p2', name: 'كريم', isHost: false })], false),
    true
  );
  assert.equal(
    canStartGame([makePlayer({ id: 'p1' }), makePlayer({ id: 'p2', connected: false })], false),
    false
  );
  assert.equal(
    canStartGame([makePlayer({ id: 'p1' }), makePlayer({ id: 'p2' })], true),
    false
  );
});

test('canInspectClue enforces action points, round unlock, and single discovery', () => {
  const player = makePlayer({ actionPoints: 1 });
  assert.equal(
    canInspectClue({
      player,
      clue: { roundAvailable: 1, discoveredById: null },
      currentRound: 1,
      phase: 'INVESTIGATION',
    }).ok,
    true
  );
  assert.equal(
    canInspectClue({
      player,
      clue: { roundAvailable: 2, discoveredById: null },
      currentRound: 1,
      phase: 'INVESTIGATION',
    }).ok,
    false
  );
  assert.equal(
    canInspectClue({
      player: makePlayer({ actionPoints: 0 }),
      clue: { roundAvailable: 1, discoveredById: null },
      currentRound: 1,
      phase: 'INVESTIGATION',
    }).ok,
    false
  );
});

test('projectCaseForPlayer hides culprit secrets and unshared clue details from teammates', () => {
  const secret = makeSampleCase();
  const clueMap = new Map([
    ['c1', { discoveredById: 'p1', discoveredByName: 'طارق', shared: false }],
    ['c2', { discoveredById: 'p1', discoveredByName: 'طارق', shared: true }],
  ]);

  const forP1 = projectCaseForPlayer(secret, clueMap, 'p1', 2);
  const forP2 = projectCaseForPlayer(secret, clueMap, 'p2', 2);

  assert.equal(forP1.clues[0].detail !== null, true);
  assert.equal(forP2.clues[0].detail, null);
  assert.equal(forP2.clues[1].detail !== null, true);
  assert.equal(forP2.activeTwists.length, 1);
  assert.equal('culpritId' in forP2, false);
});

test('getNextRoundTransition advances rounds 1->2->3->4->5->6->ACCUSATION', () => {
  assert.deepEqual(getNextRoundTransition(1, 6), { nextPhase: 'INVESTIGATION', nextRound: 2 });
  assert.deepEqual(getNextRoundTransition(3, 6), { nextPhase: 'INVESTIGATION', nextRound: 4 });
  assert.deepEqual(getNextRoundTransition(5, 6), { nextPhase: 'INVESTIGATION', nextRound: 6 });
  assert.deepEqual(getNextRoundTransition(6, 6), { nextPhase: 'ACCUSATION', nextRound: 6 });
});

test('evaluateAccusation and buildResolutionSummary score players and determine team victory', () => {
  const secret = makeSampleCase();
  const players = [
    makePlayer({ id: 'p1', name: 'طارق' }),
    makePlayer({ id: 'p2', name: 'سارة', isHost: false }),
  ];

  const evalPerfect = evaluateAccusation(
    { playerId: 'p1', culpritId: 's2', weapon: 'سم في الشاي', motive: 'تغطية الاختلاس' },
    secret
  );
  assert.equal(evalPerfect.score, 100);

  const summary = buildResolutionSummary(
    secret,
    [
      { playerId: 'p1', culpritId: 's2', weapon: 'سم في الشاي', motive: 'تغطية الاختلاس' },
      { playerId: 'p2', culpritId: 's1', weapon: 'خنجر فضي', motive: 'الابتزاز' },
    ],
    players
  );
  assert.equal(summary.correctAccusers, 1);
  assert.equal(summary.teamVictory, true);
  assert.equal(summary.playerResults[0].score, 100);
  assert.equal(summary.playerResults[1].score, 0);
  assert.equal(summary.unresolvedDoubt.length > 0, true);
});

test('resolveSettingKey and assignDetectiveRole return valid values', () => {
  assert.equal(resolveSettingKey('museum'), 'museum');
  assert.equal(resolveSettingKey('observatory'), 'observatory');
  assert.equal(
    ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'].includes(
      resolveSettingKey('random', () => 0.85)
    ),
    true
  );
  assert.equal(assignDetectiveRole(0).role, 'lead');
  assert.equal(assignDetectiveRole(3).role, 'interrogator');
});
