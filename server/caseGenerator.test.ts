import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAiCasePayload } from './caseGenerator';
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
