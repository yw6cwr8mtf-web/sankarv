/**
 * Baseline/after measurement for story uniqueness + default-view text load.
 *
 * Run: node --import tsx scripts/measure-uniqueness.ts
 *
 * The same script is used before and after the visual/unique-stories change
 * so the numbers are directly comparable. When the engine exports a richer
 * room-history API (summarizeCaseHistory), the room simulation uses it the
 * same way server.ts does; otherwise it falls back to the legacy
 * signature-set behaviour.
 */
import type { CaseSecret, GameDifficulty, SettingKey } from '../src/shared/types';

const engine = await import('../server/proceduralEngine');
const { generateProceduralCase } = engine;
const summarizeCaseHistory = (engine as Record<string, unknown>).summarizeCaseHistory as
  | ((c: CaseSecret) => unknown)
  | undefined;

const SETTINGS: SettingKey[] = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'];
const DIFFICULTIES: GameDifficulty[] = ['relaxed', 'classic', 'hard'];

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function nameSet(c: CaseSecret): string {
  return c.suspects.map((s) => s.name).sort().join('|');
}

function comboKey(c: CaseSecret): string {
  const culprit = c.suspects.find((s) => s.isCulprit);
  return `${c.victimName}|${culprit?.name}|${c.trueWeapon}|${c.trueMotive}`;
}

function twistSignature(c: CaseSecret): string {
  return c.twists.map((t) => t.title).join('|');
}

function eventSignature(c: CaseSecret): string {
  return c.clues.map((cl) => cl.title).join('|');
}

// ---------------------------------------------------------------------------
// 1) Global sampling: 300 cases across settings x difficulties
// ---------------------------------------------------------------------------
const TOTAL = 300;
const cases: CaseSecret[] = [];
for (let i = 0; i < TOTAL; i++) {
  const setting = SETTINGS[i % SETTINGS.length];
  const difficulty = DIFFICULTIES[i % DIFFICULTIES.length];
  cases.push(generateProceduralCase(setting, new Set(), seededRandom(4242 + i * 131), difficulty));
}

const distinctNameSets = new Set(cases.map(nameSet));
const distinctVictims = new Set(cases.map((c) => c.victimName));
const distinctCombos = new Set(cases.map(comboKey));
const distinctTwistSigs = new Set(cases.map(twistSignature));
const distinctEventSigs = new Set(cases.map(eventSignature));
const allSuspectNames = new Set(cases.flatMap((c) => c.suspects.map((s) => s.name)));
const allWeapons = new Set(cases.map((c) => c.trueWeapon));
const allMotives = new Set(cases.map((c) => c.trueMotive));

let consecutiveShareName = 0;
let consecutiveShareVictim = 0;
let consecutiveShareNameSet = 0;
for (let i = 1; i < cases.length; i++) {
  const prev = new Set(cases[i - 1].suspects.map((s) => s.name));
  if (cases[i].suspects.some((s) => prev.has(s.name))) consecutiveShareName++;
  if (cases[i].victimName === cases[i - 1].victimName) consecutiveShareVictim++;
  if (nameSet(cases[i]) === nameSet(cases[i - 1])) consecutiveShareNameSet++;
}

console.log('=== GLOBAL SAMPLING (300 procedural cases) ===');
console.log(`distinct suspect name sets : ${distinctNameSets.size} / ${TOTAL} (${((distinctNameSets.size / TOTAL) * 100).toFixed(1)}%)`);
console.log(`distinct suspect names     : ${allSuspectNames.size}`);
console.log(`distinct victims           : ${distinctVictims.size}`);
console.log(`distinct (victim,culprit,weapon,motive) combos: ${distinctCombos.size} / ${TOTAL}`);
console.log(`distinct true weapons      : ${allWeapons.size}`);
console.log(`distinct true motives      : ${allMotives.size}`);
console.log(`distinct twist signatures  : ${distinctTwistSigs.size} / ${TOTAL}`);
console.log(`distinct clue-title signatures: ${distinctEventSigs.size} / ${TOTAL}`);
console.log(`consecutive cases sharing >=1 suspect name: ${consecutiveShareName} / ${TOTAL - 1}`);
console.log(`consecutive cases sharing victim          : ${consecutiveShareVictim} / ${TOTAL - 1}`);
console.log(`consecutive cases with identical name set : ${consecutiveShareNameSet} / ${TOTAL - 1}`);

// ---------------------------------------------------------------------------
// 2) Room simulation: one room plays 10 consecutive cases (rematches)
// ---------------------------------------------------------------------------
console.log('\n=== ROOM SIMULATION (10 consecutive rematches, same room) ===');
const ROOM_CASES = 10;
const signatures = new Set<string>();
const history: unknown[] = [];
const roomCases: CaseSecret[] = [];
for (let i = 0; i < ROOM_CASES; i++) {
  const setting = SETTINGS[i % SETTINGS.length];
  const difficulty = DIFFICULTIES[i % DIFFICULTIES.length];
  const c = (
    generateProceduralCase as (
      s: SettingKey,
      sigs: Set<string>,
      rnd: () => number,
      d: GameDifficulty,
      h?: unknown[]
    ) => CaseSecret
  )(setting, signatures, seededRandom(777 + i * 977), difficulty, history);
  const culprit = c.suspects.find((s) => s.isCulprit);
  // Mirror server.ts bookkeeping.
  signatures.add(`${c.title}|${c.victimName}|${culprit?.name ?? ''}`);
  if (summarizeCaseHistory) history.push(summarizeCaseHistory(c));
  roomCases.push(c);
  console.log(
    `case ${i + 1}: victim=${c.victimName} | suspects=[${c.suspects.map((s) => s.name).join('، ')}] | weapon=${c.trueWeapon} | motive=${c.trueMotive}`
  );
}

let roomConsecutiveShareName = 0;
let roomConsecutiveShareVictim = 0;
let roomConsecutiveShareSignature = 0;
const roomSignatures = new Set<string>();
for (let i = 0; i < roomCases.length; i++) {
  const c = roomCases[i];
  const sig = `${c.settingKey}|${c.suspects.find((s) => s.isCulprit)?.title}|${c.trueMotive}`;
  if (roomSignatures.has(sig)) roomConsecutiveShareSignature++;
  roomSignatures.add(sig);
  if (i > 0) {
    const prev = new Set(roomCases[i - 1].suspects.map((s) => s.name));
    if (c.suspects.some((s) => prev.has(s.name))) roomConsecutiveShareName++;
    if (c.victimName === roomCases[i - 1].victimName) roomConsecutiveShareVictim++;
  }
}
const roomDistinctNameSets = new Set(roomCases.map(nameSet));
console.log(`room: distinct name sets ${roomDistinctNameSets.size} / ${ROOM_CASES}`);
console.log(`room: consecutive cases sharing >=1 suspect name: ${roomConsecutiveShareName} / ${ROOM_CASES - 1}`);
console.log(`room: consecutive cases sharing victim          : ${roomConsecutiveShareVictim} / ${ROOM_CASES - 1}`);
console.log(`room: repeated (setting+culprit title+motive) signatures: ${roomConsecutiveShareSignature}`);

// ---------------------------------------------------------------------------
// 3) Default-view text load (what a player must read)
// ---------------------------------------------------------------------------
console.log('\n=== DEFAULT-VIEW TEXT LOAD (sample case) ===');
const sample = generateProceduralCase('manor', new Set(), seededRandom(2026), 'classic');

// Briefing default view: header + victim card + opening summary + setting
// description + role perk line + 4 suspect cards (relation, demeanor, alibi).
const ROLE_PERK_CHARS = 'قدرتك الخاصة: أول سجل تفحصه كل جولة مجاني، وتصلك تلميحات تناقض من الأدلة المشتركة.'.length;
const briefingDataChars =
  sample.title.length +
  sample.victimName.length +
  sample.victimTitle.length +
  sample.timeOfDeath.length +
  sample.causeOfDeath.length +
  sample.openingSummary.length +
  sample.settingDescription.length +
  ROLE_PERK_CHARS +
  sample.suspects.reduce(
    (sum, s) => sum + s.name.length + s.title.length + s.relationToVictim.length + s.demeanor.length + s.alibi.length,
    0
  );

// Investigation default view (round 1, clues tab) before first action:
// twist title + description + 3 clue cards (title + category/location + status text).
const twist1 = sample.twists.find((t) => t.round === 1)!;
const round1Clues = sample.clues.filter((c) => c.roundAvailable === 1);
const investigationBeforeAction =
  twist1.title.length +
  twist1.description.length +
  round1Clues.reduce((sum, c) => sum + c.title.length + c.locationHint.length + 60, 0); // +60 ≈ status line

// Reading load during a full case: every clue detail + every preset answer.
const fullClueText = sample.clues.reduce((sum, c) => sum + c.detail.length, 0);
const fullAnswerText = sample.suspects.reduce(
  (sum, s) => sum + s.presetAnswers.reduce((a, ans) => a + ans.length, 0),
  0
);
const twistText = sample.twists.reduce((sum, t) => sum + t.title.length + t.description.length, 0);

console.log(`briefing data-driven chars (default view)      : ${briefingDataChars}`);
console.log(`investigation chars visible before 1st action  : ${investigationBeforeAction}`);
console.log(`all 18 clue details (must read to deduce)      : ${fullClueText}`);
console.log(`all preset interrogation answers               : ${fullAnswerText}`);
console.log(`all 6 twist texts                              : ${twistText}`);
console.log(`openingSummary chars: ${sample.openingSummary.length} | settingDescription chars: ${sample.settingDescription.length}`);
console.log(
  `avg clue detail chars: ${(fullClueText / 18).toFixed(0)} | avg preset answer chars: ${(fullAnswerText / 12).toFixed(0)}`
);

// ---------------------------------------------------------------------------
// 4) NEW visual-first UI default-view text load (captions/labels only;
//    long prose lives behind tap-to-expand)
// ---------------------------------------------------------------------------
console.log('\n=== NEW UI DEFAULT-VIEW TEXT LOAD (sample case) ===');
const hookSentence = (sample.openingSummary.match(/^[^.!؟]+[.!؟]?/)?.[0] ?? '').trim();
const ROLE_PERK_SHORT_CHARS = 'محلل: أول سجل كل جولة مجاناً + تلميحات تناقض'.length;
// Briefing: title + victim name/title/time/cause + one-line hook + role perk
// chip + 4 suspect cards (name + profession + relation chip). Alibis,
// demeanours, full story and setting description are behind expanders.
const newBriefingChars =
  sample.title.length +
  sample.victimName.length +
  sample.victimTitle.length +
  sample.timeOfDeath.length +
  sample.causeOfDeath.length +
  hookSentence.length +
  ROLE_PERK_SHORT_CHARS +
  sample.suspects.reduce((sum, s) => sum + s.name.length + s.title.length + s.relationToVictim.length, 0);

// Investigation (round 1, before first action): twist title chip + scene
// board captions (none discovered yet) + clue chips (titles) + selected
// clue card (title + location + short status) + suspect lineup
// (name + profession). Twist description and clue details are expanders.
const newInvestigationChars =
  twist1.title.length +
  round1Clues.reduce((sum, c) => sum + c.title.length, 0) +
  (round1Clues[0].title.length + round1Clues[0].locationHint.length + 40) + // selected card + status line
  sample.suspects.reduce((sum, s) => sum + s.name.length + s.title.length, 0);

// After discovering all round-1 clues: board captions (summaries) replace
// full details in the default view.
const discoveredCaptionChars = round1Clues.reduce((sum, c) => sum + (c.summary?.length ?? 0), 0);
const discoveredDetailChars = round1Clues.reduce((sum, c) => sum + c.detail.length, 0);
const allSummaryChars = sample.clues.reduce((sum, c) => sum + (c.summary?.length ?? 0), 0);

console.log(`NEW briefing default-view chars                : ${newBriefingChars}`);
console.log(`NEW investigation chars before 1st action      : ${newInvestigationChars}`);
console.log(`round-1 clue captions (board, default)         : ${discoveredCaptionChars} chars vs ${discoveredDetailChars} chars of full detail`);
console.log(`all 18 clue summaries (default captions)       : ${allSummaryChars} chars vs ${fullClueText} chars of full detail`);
console.log(`avg clue summary chars: ${(allSummaryChars / 18).toFixed(0)}`);
