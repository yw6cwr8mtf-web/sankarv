import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerProceduralInterrogation,
  generateProceduralCase,
} from './proceduralEngine';
import { validateCaseFairness } from './caseFairness';

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('generateProceduralCase generates a complete 6-round case for each of the 6 settings', () => {
  for (const setting of ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'] as const) {
    const mystery = generateProceduralCase(setting);
    assert.equal(mystery.settingKey, setting);
    assert.equal(mystery.suspects.length, 4);
    assert.equal(mystery.clues.length, 18);
    assert.equal(mystery.twists.length, 6);
    assert.equal(mystery.unresolvedDoubt.length > 20, true);

    const culprits = mystery.suspects.filter((s) => s.isCulprit);
    assert.equal(culprits.length, 1);
    assert.equal(culprits[0].id, mystery.culpritId);

    assert.equal(mystery.candidateWeapons.includes(mystery.trueWeapon), true);
    assert.equal(mystery.candidateMotives.includes(mystery.trueMotive), true);

    for (let r = 1; r <= 6; r++) {
      assert.equal(mystery.clues.filter((c) => c.roundAvailable === r).length, 3);
      assert.equal(mystery.twists.some((t) => t.round === r), true);
    }
  }
});

test('generateProceduralCase varies stories across consecutive runs', () => {
  const signatures = new Set<string>();
  const titles = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const c = generateProceduralCase('manor', signatures);
    const culprit = c.suspects.find((s) => s.isCulprit)!;
    signatures.add(`${c.title}|${c.victimName}|${culprit.name}`);
    titles.add(`${c.victimName}|${culprit.name}|${c.trueWeapon}`);
  }
  assert.equal(titles.size >= 4, true);
});

test('procedural cases are fair (solvable) across many seeds and all difficulties', () => {
  const settings = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'] as const;
  const difficulties = ['relaxed', 'classic', 'hard'] as const;
  for (const difficulty of difficulties) {
    for (let seed = 1; seed <= 12; seed++) {
      const mystery = generateProceduralCase(
        settings[seed % settings.length],
        new Set(),
        seededRandom(seed * 7919),
        difficulty
      );
      const report = validateCaseFairness(mystery);
      assert.equal(report.ok, true, `${difficulty}/seed ${seed}: ${report.issues.join('؛ ')}`);
      // The culprit must not be named in every late clue (no railroad).
      const culprit = mystery.suspects.find((s) => s.isCulprit)!;
      const lateNaming = mystery.clues.filter(
        (c) => c.roundAvailable >= 4 && c.detail.includes(culprit.name)
      ).length;
      assert.equal(lateNaming <= 6, true);
    }
  }
});

test('procedural clue titles vary across seeds', () => {
  const titleSets = new Set<string>();
  for (let seed = 1; seed <= 8; seed++) {
    const mystery = generateProceduralCase('manor', new Set(), seededRandom(seed * 104729));
    titleSets.add(mystery.clues.map((c) => c.title).join('|'));
  }
  assert.equal(titleSets.size >= 3, true);
});

test('answerProceduralInterrogation handles preset and custom questions', () => {
  const c = generateProceduralCase('train');
  const suspect = c.suspects[0];
  const presetReply = answerProceduralInterrogation(suspect, suspect.suggestedQuestions[0], 0);
  assert.equal(presetReply, suspect.presetAnswers[0]);

  const customReply = answerProceduralInterrogation(suspect, 'أين كنت وقت الجريمة؟');
  assert.equal(customReply.length > 10, true);
});
