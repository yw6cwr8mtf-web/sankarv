import type { ClueCategory, CluePublic, SettingKey } from '../shared/types';

/**
 * Scene-board marker placement.
 *
 * Every clue of the current (or a past) round gets a marker pinned to the
 * crime-scene image. Placement is deterministic: clues are ordered by
 * round then id, and each clue takes the next anchor from its category's
 * anchor list for the setting. Locked future clues NEVER get a marker, so
 * the board cannot leak their titles, hints, or positions.
 */

export interface SceneAnchor {
  /** Horizontal position, percent of board width (0-100). */
  x: number;
  /** Vertical position, percent of board height (0-100). */
  y: number;
}

export interface SceneMarker {
  clueId: string;
  category: ClueCategory;
  anchor: SceneAnchor;
}

/**
 * Six anchors per category per setting (18 clues = 6 per category in the
 * standard case shape). Positions are spread over plausible regions of
 * each scene image and hand-jittered per setting so boards do not look
 * like identical grids.
 */
export const SCENE_ANCHORS: Record<SettingKey, Record<ClueCategory, SceneAnchor[]>> = {
  manor: {
    scene: [
      { x: 18, y: 62 }, { x: 82, y: 58 }, { x: 50, y: 78 },
      { x: 30, y: 40 }, { x: 68, y: 36 }, { x: 50, y: 22 },
    ],
    forensic: [
      { x: 38, y: 66 }, { x: 60, y: 70 }, { x: 24, y: 82 },
      { x: 76, y: 80 }, { x: 44, y: 52 }, { x: 58, y: 30 },
    ],
    records: [
      { x: 12, y: 30 }, { x: 88, y: 28 }, { x: 34, y: 24 },
      { x: 66, y: 48 }, { x: 22, y: 50 }, { x: 80, y: 44 },
    ],
  },
  train: {
    scene: [
      { x: 22, y: 58 }, { x: 78, y: 62 }, { x: 50, y: 74 },
      { x: 36, y: 38 }, { x: 64, y: 34 }, { x: 50, y: 20 },
    ],
    forensic: [
      { x: 42, y: 64 }, { x: 58, y: 68 }, { x: 28, y: 80 },
      { x: 72, y: 78 }, { x: 40, y: 50 }, { x: 62, y: 28 },
    ],
    records: [
      { x: 14, y: 28 }, { x: 86, y: 30 }, { x: 32, y: 22 },
      { x: 70, y: 46 }, { x: 20, y: 48 }, { x: 82, y: 42 },
    ],
  },
  yacht: {
    scene: [
      { x: 16, y: 60 }, { x: 84, y: 56 }, { x: 48, y: 76 },
      { x: 28, y: 42 }, { x: 70, y: 38 }, { x: 52, y: 24 },
    ],
    forensic: [
      { x: 36, y: 68 }, { x: 62, y: 72 }, { x: 26, y: 84 },
      { x: 74, y: 82 }, { x: 46, y: 54 }, { x: 56, y: 32 },
    ],
    records: [
      { x: 12, y: 32 }, { x: 88, y: 26 }, { x: 36, y: 26 },
      { x: 64, y: 50 }, { x: 24, y: 52 }, { x: 78, y: 46 },
    ],
  },
  museum: {
    scene: [
      { x: 20, y: 64 }, { x: 80, y: 60 }, { x: 50, y: 80 },
      { x: 32, y: 42 }, { x: 66, y: 38 }, { x: 48, y: 20 },
    ],
    forensic: [
      { x: 40, y: 70 }, { x: 60, y: 74 }, { x: 24, y: 86 },
      { x: 78, y: 84 }, { x: 42, y: 56 }, { x: 60, y: 34 },
    ],
    records: [
      { x: 14, y: 34 }, { x: 86, y: 32 }, { x: 34, y: 28 },
      { x: 68, y: 52 }, { x: 22, y: 54 }, { x: 80, y: 48 },
    ],
  },
  hotel: {
    scene: [
      { x: 24, y: 60 }, { x: 76, y: 64 }, { x: 52, y: 78 },
      { x: 34, y: 40 }, { x: 62, y: 36 }, { x: 46, y: 22 },
    ],
    forensic: [
      { x: 44, y: 66 }, { x: 56, y: 70 }, { x: 30, y: 82 },
      { x: 70, y: 80 }, { x: 38, y: 52 }, { x: 64, y: 30 },
    ],
    records: [
      { x: 16, y: 30 }, { x: 84, y: 28 }, { x: 30, y: 24 },
      { x: 72, y: 48 }, { x: 18, y: 50 }, { x: 84, y: 44 },
    ],
  },
  observatory: {
    scene: [
      { x: 18, y: 56 }, { x: 82, y: 52 }, { x: 50, y: 72 },
      { x: 30, y: 36 }, { x: 68, y: 32 }, { x: 50, y: 18 },
    ],
    forensic: [
      { x: 38, y: 62 }, { x: 62, y: 66 }, { x: 24, y: 78 },
      { x: 76, y: 76 }, { x: 44, y: 48 }, { x: 58, y: 26 },
    ],
    records: [
      { x: 12, y: 26 }, { x: 88, y: 24 }, { x: 34, y: 20 },
      { x: 66, y: 44 }, { x: 22, y: 46 }, { x: 80, y: 40 },
    ],
  },
};

function clueOrder(a: CluePublic, b: CluePublic): number {
  if (a.roundAvailable !== b.roundAvailable) return a.roundAvailable - b.roundAvailable;
  return a.id.localeCompare(b.id, 'en', { numeric: true });
}

/**
 * Markers for every clue visible in the current round. Locked clues
 * (roundAvailable > currentRound, or flagged locked by projection) are
 * excluded entirely.
 */
export function getSceneMarkers(
  clues: CluePublic[],
  settingKey: SettingKey,
  currentRound: number,
): SceneMarker[] {
  const anchors = SCENE_ANCHORS[settingKey] ?? SCENE_ANCHORS.manor;
  const slotByCategory: Record<ClueCategory, number> = { scene: 0, forensic: 0, records: 0 };
  const markers: SceneMarker[] = [];
  for (const clue of [...clues].sort(clueOrder)) {
    if (clue.locked || clue.roundAvailable > currentRound) continue;
    const list = anchors[clue.category];
    const slot = slotByCategory[clue.category]++;
    markers.push({
      clueId: clue.id,
      category: clue.category,
      anchor: list[slot % list.length],
    });
  }
  return markers;
}

export function countLockedClues(clues: CluePublic[], currentRound: number): number {
  return clues.filter((c) => c.locked || c.roundAvailable > currentRound).length;
}
