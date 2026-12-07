import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AiCaseGenerationError,
  generateAiCaseWithValidation,
  generateDynamicCase,
  normalizeAiCasePayload,
  suspectReplyWithFallback,
  validateCaseNovelty,
} from './caseGenerator';
import type { CaseHistoryEntry } from './proceduralEngine';
import { validateCaseFairness } from './caseFairness';
import type { SettingKey } from '../src/shared/types';

test('normalizeAiCasePayload guarantees 18 clues (3 per round across 6 rounds), 6 twists, 4 weapons/motives, and unresolvedDoubt for all 6 settings', () => {
  const settings: SettingKey[] = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'];

  for (const setting of settings) {
    const partialPayload = {
      title: `قضية اختبار في ${setting}`,
      victimName: 'الضحية الاختبارية',
      culpritId: 'suspect-2',
      trueWeapon: 'سم خاص',
      trueMotive: 'الانتقام',
      candidateWeapons: ['سم خاص'],
      candidateMotives: ['الانتقام', 'السرقة'],
      suspects: [
        { id: 'suspect-1', name: 'شخص 1', isCulprit: false },
        { id: 'suspect-2', name: 'شخص 2', isCulprit: true },
        { id: 'suspect-3', name: 'شخص 3', isCulprit: false },
        { id: 'suspect-4', name: 'شخص 4', isCulprit: false },
      ],
      clues: [
        { id: 'c1', title: 'دليل ١', category: 'scene', roundAvailable: 1, detail: 'تفصيل ١' },
        { id: 'c2', title: 'دليل ٢', category: 'forensic', roundAvailable: 3, detail: 'تفصيل ٢' },
      ],
      twists: [
        { round: 1, title: 'تويست 1', description: 'وصف 1' },
      ],
    };

    const normalized = normalizeAiCasePayload(partialPayload, setting);
    assert.equal(normalized.settingKey, setting);
    assert.equal(normalized.suspects.length, 4);
    assert.equal(normalized.suspects.filter((s) => s.isCulprit).length, 1);
    assert.equal(normalized.clues.length, 18);
    for (let r = 1; r <= 6; r++) {
      assert.equal(normalized.clues.filter((c) => c.roundAvailable === r).length, 3);
    }
    assert.equal(normalized.twists.length, 6);
    assert.deepEqual(normalized.twists.map((t) => t.round), [1, 2, 3, 4, 5, 6]);
    assert.equal(normalized.candidateWeapons.length, 4);
    assert.equal(normalized.candidateMotives.length, 4);
    assert.ok(normalized.candidateWeapons.includes(normalized.trueWeapon));
    assert.ok(normalized.candidateMotives.includes(normalized.trueMotive));
    assert.ok(normalized.unresolvedDoubt.length > 20);
    assert.ok(normalized.fullSolution.length > 20);
  }
});

test('normalizeAiCasePayload repairs unfair payloads so the case is solvable', () => {
  const unfair = {
    culpritId: 'suspect-3',
    trueWeapon: 'حبل حريري',
    trueMotive: 'سرقة الميراث',
    candidateWeapons: ['حبل حريري'],
    candidateMotives: ['سرقة الميراث'],
    suspects: [
      { id: 'suspect-1', name: 'سارة', isCulprit: false },
      { id: 'suspect-2', name: 'كريم', isCulprit: false },
      { id: 'suspect-3', name: 'منى', isCulprit: true },
      { id: 'suspect-4', name: 'علي', isCulprit: false },
    ],
    clues: Array.from({ length: 18 }, (_, i) => ({
      id: `c${i + 1}`,
      title: `دليل ${i + 1}`,
      category: 'scene',
      roundAvailable: Math.floor(i / 3) + 1,
      detail: 'تفصيل غامض لا يشير إلى أحد.',
    })),
    twists: [],
  };
  const normalized = normalizeAiCasePayload(unfair, 'manor');
  const report = validateCaseFairness(normalized);
  assert.equal(report.ok, true, report.issues.join('؛ '));
});

test('generateAiCaseWithValidation throws an Arabic AiCaseGenerationError instead of substituting a procedural case', async () => {
  await assert.rejects(
    generateAiCaseWithValidation(async () => {
      throw new Error('API_KEY_INVALID raw provider payload');
    }),
    (err: unknown) => {
      assert.ok(err instanceof AiCaseGenerationError);
      assert.ok(err.message.includes('مفتاح'), `Arabic reason category: ${err.message}`);
      assert.ok(!err.message.includes('API_KEY_INVALID'), 'raw provider error must not leak');
      assert.ok(!err.message.includes('raw provider payload'), 'raw provider error must not leak');
      return true;
    }
  );
});

test('generateDynamicCase with engine ai and no configured key awaits a host decision instead of switching engines', async () => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    await assert.rejects(generateDynamicCase('train', new Set(), 'ai'), (err: unknown) => {
      assert.ok(err instanceof AiCaseGenerationError);
      assert.ok(err.message.includes('مفتاح'), `no-key message: ${err.message}`);
      assert.ok(err.message.includes('البحث السريع'), 'message offers fast search approval');
      return true;
    });
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test('generateAiCaseWithValidation passes through a healthy AI case', async () => {
  const healthy = normalizeAiCasePayload(
    {
      culpritId: 'suspect-1',
      trueWeapon: 'سم خاص',
      trueMotive: 'الانتقام',
      suspects: [
        { id: 'suspect-1', name: 'أ', isCulprit: true },
        { id: 'suspect-2', name: 'ب', isCulprit: false },
        { id: 'suspect-3', name: 'ج', isCulprit: false },
        { id: 'suspect-4', name: 'د', isCulprit: false },
      ],
      clues: [],
      twists: [],
    },
    'yacht'
  );
  const result = await generateAiCaseWithValidation(async () => healthy);
  assert.equal(result, healthy);
  assert.equal(validateCaseFairness(result).ok, true);
});

test('suspectReplyWithFallback falls back procedurally on AI failure or empty replies', async () => {
  const onThrow = await suspectReplyWithFallback(
    async () => {
      throw new Error('503');
    },
    () => 'إجابة إجرائية'
  );
  assert.equal(onThrow, 'إجابة إجرائية');
  const onEmpty = await suspectReplyWithFallback(async () => '   ', () => 'إجابة إجرائية');
  assert.equal(onEmpty, 'إجابة إجرائية');
  const onOk = await suspectReplyWithFallback(async () => 'إجابة ذكية', () => 'إجابة إجرائية');
  assert.equal(onOk, 'إجابة ذكية');
});

test('validateCaseNovelty rejects AI cases reusing recent suspect or victim names', async () => {
  const history: CaseHistoryEntry[] = [
    {
      suspectNames: ['فريد الدسوقي', 'ليلى رأفت', 'طارق زهران', 'سلمى الشاذلي'],
      victimName: 'عادل ناصف',
      settingKey: 'manor',
      culpritProfession: 'المحامي',
      motiveType: 'conceal',
      signature: 'manor|المحامي|conceal',
    },
  ];
  const fresh = normalizeAiCasePayload(
    {
      title: 'قضية جديدة',
      victimName: 'ضحية مختلفة تماماً',
      culpritId: 'suspect-1',
      suspects: [
        { id: 'suspect-1', name: 'اسم جديد أول', isCulprit: true },
        { id: 'suspect-2', name: 'اسم جديد ثانٍ', isCulprit: false },
        { id: 'suspect-3', name: 'اسم جديد ثالث', isCulprit: false },
        { id: 'suspect-4', name: 'اسم جديد رابع', isCulprit: false },
      ],
    },
    'manor',
  );
  assert.equal(validateCaseNovelty(fresh, history), null);

  const reusedSuspect = normalizeAiCasePayload(
    {
      title: 'قضية مكررة',
      victimName: 'ضحية مختلفة تماماً',
      culpritId: 'suspect-1',
      suspects: [
        { id: 'suspect-1', name: 'فريد بيك الدسوقي', isCulprit: true },
        { id: 'suspect-2', name: 'اسم جديد ثانٍ', isCulprit: false },
        { id: 'suspect-3', name: 'اسم جديد ثالث', isCulprit: false },
        { id: 'suspect-4', name: 'اسم جديد رابع', isCulprit: false },
      ],
    },
    'manor',
  );
  assert.notEqual(validateCaseNovelty(reusedSuspect, history), null);

  const reusedVictim = normalizeAiCasePayload(
    {
      title: 'قضية مكررة',
      victimName: 'عادل ناصف',
      culpritId: 'suspect-1',
      suspects: [
        { id: 'suspect-1', name: 'اسم جديد أول', isCulprit: true },
        { id: 'suspect-2', name: 'اسم جديد ثانٍ', isCulprit: false },
        { id: 'suspect-3', name: 'اسم جديد ثالث', isCulprit: false },
        { id: 'suspect-4', name: 'اسم جديد رابع', isCulprit: false },
      ],
    },
    'manor',
  );
  assert.notEqual(validateCaseNovelty(reusedVictim, history), null);

  // Novelty failure surfaces as a generation failure (host decision flow),
  // never a silent engine switch.
  await assert.rejects(
    () => generateAiCaseWithValidation(async () => reusedSuspect, history),
    (err: unknown) => err instanceof AiCaseGenerationError,
  );
  const accepted = await generateAiCaseWithValidation(async () => fresh, history);
  assert.equal(accepted.victimName, 'ضحية مختلفة تماماً');
});
