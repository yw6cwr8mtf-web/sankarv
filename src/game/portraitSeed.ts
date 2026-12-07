/**
 * Deterministic combinatorial portrait traits.
 *
 * A suspect's portrait is derived from a seed string built from their
 * identity (name + title + age), so every generated person looks distinct
 * and the same person always renders the same portrait. Traits combine
 * multiplicatively: 8 accessories x 8 palettes x 6 hair styles x 4 skin
 * tones x 4 backgrounds x 3 frames x 3 collars x 3 facial-hair options,
 * giving tens of thousands of distinct combinations.
 */

export interface PortraitTraits {
  accessory: number; // 0..7
  palette: number; // 0..7
  hairStyle: number; // 0..5
  skinTone: number; // 0..3
  background: number; // 0..3
  frame: number; // 0..2
  collar: number; // 0..2
  facialHair: number; // 0..2
  earrings: boolean;
}

export const PORTRAIT_TRAIT_COUNTS = {
  accessory: 8,
  palette: 8,
  hairStyle: 6,
  skinTone: 4,
  background: 4,
  frame: 3,
  collar: 3,
  facialHair: 3,
  earrings: 2,
} as const;

export const PORTRAIT_COMBINATION_COUNT =
  PORTRAIT_TRAIT_COUNTS.accessory *
  PORTRAIT_TRAIT_COUNTS.palette *
  PORTRAIT_TRAIT_COUNTS.hairStyle *
  PORTRAIT_TRAIT_COUNTS.skinTone *
  PORTRAIT_TRAIT_COUNTS.background *
  PORTRAIT_TRAIT_COUNTS.frame *
  PORTRAIT_TRAIT_COUNTS.collar *
  PORTRAIT_TRAIT_COUNTS.facialHair *
  PORTRAIT_TRAIT_COUNTS.earrings;

/** FNV-1a hash, stable across runs and platforms. */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Small deterministic PRNG stream derived from a seed hash. */
function traitStream(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    // xorshift32
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state;
  };
}

export function portraitSeedFor(name: string, title?: string, age?: number): string {
  return `${name}|${title ?? ''}|${age ?? ''}`;
}

export function derivePortraitTraits(seed: string): PortraitTraits {
  const next = traitStream(seed);
  return {
    accessory: next() % PORTRAIT_TRAIT_COUNTS.accessory,
    palette: next() % PORTRAIT_TRAIT_COUNTS.palette,
    hairStyle: next() % PORTRAIT_TRAIT_COUNTS.hairStyle,
    skinTone: next() % PORTRAIT_TRAIT_COUNTS.skinTone,
    background: next() % PORTRAIT_TRAIT_COUNTS.background,
    frame: next() % PORTRAIT_TRAIT_COUNTS.frame,
    collar: next() % PORTRAIT_TRAIT_COUNTS.collar,
    facialHair: next() % PORTRAIT_TRAIT_COUNTS.facialHair,
    earrings: next() % PORTRAIT_TRAIT_COUNTS.earrings === 0,
  };
}

export function portraitTraitKey(traits: PortraitTraits): string {
  return [
    traits.accessory,
    traits.palette,
    traits.hairStyle,
    traits.skinTone,
    traits.background,
    traits.frame,
    traits.collar,
    traits.facialHair,
    traits.earrings ? 1 : 0,
  ].join('-');
}
