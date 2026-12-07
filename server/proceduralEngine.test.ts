import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerProceduralInterrogation,
  generateProceduralCase,
  summarizeCaseHistory,
  POOL_SIZES,
  type CaseHistoryEntry,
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

test('round-1 lead does not deterministically identify the culprit', () => {
  const settings = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'] as const;
  let leadIsCulprit = 0;
  let culpritIsPredecessorOfLead = 0;
  let omittedFromBlackmailIsCulprit = 0;
  const total = 300;
  for (let i = 0; i < total; i++) {
    const c = generateProceduralCase(settings[i % settings.length], new Set(), seededRandom(1000 + i * 31));
    const culprit = c.suspects.find((s) => s.isCulprit)!;
    const leadClue = c.clues.find((cl) => cl.id === 'clue-3')!;
    const leadName = leadClue.title.replace('خيط أولي مريب ضد ', '');
    const leadIdx = c.suspects.findIndex((s) => s.name === leadName);
    assert.notEqual(leadIdx, -1);
    if (leadName === culprit.name) leadIsCulprit++;
    const predecessor = c.suspects[(leadIdx + c.suspects.length - 1) % c.suspects.length];
    if (predecessor.id === culprit.id) culpritIsPredecessorOfLead++;
    const blackmail = c.clues.find((cl) => cl.id === 'clue-7')!;
    const omitted = c.suspects.filter((s) => !blackmail.detail.includes(s.name));
    if (omitted.length === 1 && omitted[0].id === culprit.id) omittedFromBlackmailIsCulprit++;
  }
  // The lead sometimes truly points at the culprit, and list position
  // relative to the lead carries no deterministic signal.
  assert.equal(leadIsCulprit / total > 0.15 && leadIsCulprit / total < 0.5, true);
  assert.equal(culpritIsPredecessorOfLead / total < 0.5, true);
  // Being omitted from the blackmail list sometimes means the culprit.
  assert.equal(omittedFromBlackmailIsCulprit > 0, true);
});

test('preset answers do not systematically expose the culprit', () => {
  let allInnocentsNameCulprit = 0;
  let culpritConfessesDecoy = 0;
  const total = 200;
  for (let i = 0; i < total; i++) {
    const c = generateProceduralCase('museum', new Set(), seededRandom(5000 + i * 17));
    const culprit = c.suspects.find((s) => s.isCulprit)!;
    const innocents = c.suspects.filter((s) => !s.isCulprit);
    if (innocents.every((s) => s.presetAnswers[2].includes(culprit.name))) allInnocentsNameCulprit++;
    if (culprit.presetAnswers[1].includes('سأعترف بشيء واحد')) culpritConfessesDecoy++;
    // The culprit also deflects onto a named innocent, like everyone else.
    assert.equal(innocents.some((s) => culprit.presetAnswers[2].includes(s.name)), true);
  }
  assert.equal(allInnocentsNameCulprit / total < 0.1, true);
  assert.equal(culpritConfessesDecoy, total);
});

test('free-text interrogation answers mirror innocent structure for the culprit', () => {
  for (let i = 0; i < 20; i++) {
    const c = generateProceduralCase('hotel', new Set(), seededRandom(9000 + i * 13));
    const culprit = c.suspects.find((s) => s.isCulprit)!;
    const motiveAnswer = answerProceduralInterrogation(culprit, 'ما دافعك وخلافك مع الضحية؟');
    assert.equal(motiveAnswer.includes('سر صغير'), true);
    assert.equal(motiveAnswer.includes('لا يوجد أي دافع'), false);
    assert.equal(motiveAnswer.includes('هو الجاني الحقيقي'), false);
    const defaultAnswer = answerProceduralInterrogation(culprit, 'حدثني عن الليلة');
    assert.equal(defaultAnswer.includes('هو الجاني الحقيقي'), false);
    assert.equal(defaultAnswer.includes('دون محامٍ'), false);
  }
});

test('story uniqueness: 300 sampled cases have near-total name-set, victim and signature uniqueness', () => {
  const settings = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'] as const;
  const difficulties = ['relaxed', 'classic', 'hard'] as const;
  const nameSets = new Set<string>();
  const allNames = new Set<string>();
  const victims = new Set<string>();
  const signatures = new Set<string>();
  const weapons = new Set<string>();
  const motives = new Set<string>();
  const twistSignatures = new Set<string>();
  const total = 300;
  for (let i = 0; i < total; i++) {
    const c = generateProceduralCase(
      settings[i % settings.length],
      new Set(),
      seededRandom(77000 + i * 31),
      difficulties[i % difficulties.length],
    );
    nameSets.add(c.suspects.map((s) => s.name).sort().join('|'));
    for (const s of c.suspects) allNames.add(s.name);
    victims.add(c.victimName);
    const entry = summarizeCaseHistory(c);
    signatures.add(entry.signature);
    weapons.add(c.trueWeapon);
    motives.add(c.trueMotive);
    twistSignatures.add(c.twists.map((t) => t.title).join('|'));
  }
  assert.equal(nameSets.size / total >= 0.99, true, `distinct name sets ${nameSets.size}/${total}`);
  assert.equal(allNames.size >= 200, true, `distinct suspect names ${allNames.size}`);
  assert.equal(victims.size >= 250, true, `distinct victims ${victims.size}`);
  assert.equal(signatures.size / total >= 0.9, true, `distinct signatures ${signatures.size}/${total}`);
  assert.equal(weapons.size >= 50, true, `distinct weapons ${weapons.size}`);
  assert.equal(motives.size >= 40, true, `distinct motives ${motives.size}`);
  assert.equal(twistSignatures.size >= 50, true, `distinct twist signatures ${twistSignatures.size}`);
});

test('room history anti-repeat: a 10-rematch room never repeats names, victim, or signature', () => {
  const settings = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'] as const;
  const history: CaseHistoryEntry[] = [];
  const nameSets = new Set<string>();
  const signatures = new Set<string>();
  let previous: CaseHistoryEntry | null = null;
  for (let i = 0; i < 10; i++) {
    const c = generateProceduralCase(
      settings[i % settings.length],
      new Set(),
      seededRandom(31337 + i * 101),
      'classic',
      history,
    );
    const entry = summarizeCaseHistory(c);
    nameSets.add([...entry.suspectNames].sort().join('|'));
    signatures.add(entry.signature);
    if (previous) {
      const shared = entry.suspectNames.filter((n) => previous!.suspectNames.includes(n));
      assert.deepEqual(shared, [], `case ${i + 1} shares suspect names with previous: ${shared}`);
      assert.notEqual(entry.victimName, previous.victimName);
      assert.notEqual(entry.signature, previous.signature);
    }
    history.push(entry);
    previous = entry;
  }
  assert.equal(nameSets.size, 10);
  assert.equal(signatures.size, 10);
});

test('identity pools are large enough for combinatorial variety', () => {
  assert.equal(POOL_SIZES.firstNames >= 60, true, `first names ${POOL_SIZES.firstNames}`);
  assert.equal(POOL_SIZES.familyNames >= 40, true, `family names ${POOL_SIZES.familyNames}`);
  for (const [setting, count] of Object.entries(POOL_SIZES.professionsPerSetting)) {
    assert.equal(count >= 12, true, `${setting} professions ${count}`);
  }
  for (const [setting, count] of Object.entries(POOL_SIZES.weaponsPerSetting)) {
    assert.equal(count >= 10, true, `${setting} weapons ${count}`);
  }
  assert.equal(POOL_SIZES.motiveVariants >= 30, true, `motive variants ${POOL_SIZES.motiveVariants}`);
  assert.equal(POOL_SIZES.behaviourTemplates >= 14, true, `behaviour templates ${POOL_SIZES.behaviourTemplates}`);
});

test('every clue carries a short board summary distinct from its detail', () => {
  for (let i = 0; i < 30; i++) {
    const c = generateProceduralCase('yacht', new Set(), seededRandom(4242 + i * 7));
    for (const clue of c.clues) {
      assert.equal(clue.summary.length > 0, true, `${clue.id} summary empty`);
      assert.equal(clue.summary.length <= 80, true, `${clue.id} summary too long: ${clue.summary}`);
      assert.notEqual(clue.summary, clue.detail);
    }
  }
});
