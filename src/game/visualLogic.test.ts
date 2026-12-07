import test from 'node:test';
import assert from 'node:assert/strict';
import type { CluePublic, SettingKey } from '../shared/types';
import { SCENE_ANCHORS, getSceneMarkers, countLockedClues } from './sceneAnchors';
import {
  PORTRAIT_COMBINATION_COUNT,
  derivePortraitTraits,
  portraitSeedFor,
  portraitTraitKey,
} from './portraitSeed';

const SETTINGS: SettingKey[] = ['manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'];
const CATEGORIES = ['scene', 'forensic', 'records'] as const;

function makeClues(): CluePublic[] {
  const clues: CluePublic[] = [];
  let n = 0;
  for (let round = 1; round <= 6; round++) {
    for (const category of CATEGORIES) {
      n++;
      clues.push({
        id: `clue-${n}`,
        title: `دليل ${n}`,
        category,
        locationHint: 'موقع',
        roundAvailable: round,
        discoveredById: null,
        discoveredByName: null,
        shared: false,
        detail: null,
        summary: null,
        locked: round > 1,
        viewedByMe: false,
      });
    }
  }
  return clues;
}

test('scene anchors stay inside the board and are distinct per category slot', () => {
  for (const setting of SETTINGS) {
    const seen = new Set<string>();
    for (const category of CATEGORIES) {
      const anchors = SCENE_ANCHORS[setting][category];
      assert.equal(anchors.length, 6, `${setting}/${category} anchor count`);
      for (const anchor of anchors) {
        assert.equal(anchor.x >= 4 && anchor.x <= 96, true, `${setting} x=${anchor.x}`);
        assert.equal(anchor.y >= 4 && anchor.y <= 96, true, `${setting} y=${anchor.y}`);
        const key = `${anchor.x},${anchor.y}`;
        assert.equal(seen.has(key), false, `${setting} duplicate anchor ${key}`);
        seen.add(key);
      }
    }
    assert.equal(seen.size, 18, `${setting} total distinct anchors`);
  }
});

test('scene markers cover only unlocked clues of the current round', () => {
  const clues = makeClues();
  for (const setting of SETTINGS) {
    const round1 = getSceneMarkers(clues, setting, 1);
    assert.equal(round1.length, 3, `${setting} round 1 markers`);
    assert.deepEqual(
      round1.map((m) => m.clueId).sort(),
      ['clue-1', 'clue-2', 'clue-3'],
    );
    const round6 = getSceneMarkers(
      clues.map((c) => ({ ...c, locked: false })),
      setting,
      6,
    );
    assert.equal(round6.length, 18, `${setting} round 6 markers`);
    const positions = new Set(round6.map((m) => `${m.anchor.x},${m.anchor.y}`));
    assert.equal(positions.size, 18, `${setting} round 6 distinct positions`);
  }
  assert.equal(countLockedClues(clues, 1), 15);
  // At round 6 the projection unlocks everything (locked recomputed server-side).
  const round6Clues = clues.map((c) => ({ ...c, locked: c.roundAvailable > 6 }));
  assert.equal(countLockedClues(round6Clues, 6), 0);
});

test('scene marker placement is deterministic regardless of input order', () => {
  const clues = makeClues().map((c) => ({ ...c, locked: false }));
  const forward = getSceneMarkers(clues, 'museum', 6);
  const reversed = getSceneMarkers([...clues].reverse(), 'museum', 6);
  assert.deepEqual(forward, reversed);
});

test('portrait traits are deterministic per identity seed', () => {
  const seed = portraitSeedFor('فريد الدسوقي', 'المحامي', 44);
  assert.deepEqual(derivePortraitTraits(seed), derivePortraitTraits(seed));
  const other = derivePortraitTraits(portraitSeedFor('ليلى رأفت', 'الطبيبة الشخصية', 31));
  assert.notEqual(portraitTraitKey(other), portraitTraitKey(derivePortraitTraits(seed)));
});

test('portrait variety: 200 identity seeds produce mostly distinct portraits', () => {
  assert.equal(PORTRAIT_COMBINATION_COUNT >= 10000, true, `combinations ${PORTRAIT_COMBINATION_COUNT}`);
  const keys = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const seed = portraitSeedFor(`مشتبه ${i}`, `مهنة ${i % 16}`, 24 + (i % 45));
    keys.add(portraitTraitKey(derivePortraitTraits(seed)));
  }
  assert.equal(keys.size >= 180, true, `distinct portraits ${keys.size}/200`);
});
