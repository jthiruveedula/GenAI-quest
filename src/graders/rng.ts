/**
 * Seeded RNG — the only source of randomness permitted in grading paths
 * (architecture §5.3: no `Math.random()`; randomness only through a
 * seeded RNG whose seed is in the spec).
 *
 * Algorithm: FNV-1a hash of the seed string → mulberry32 PRNG.
 * Deterministic across runs, platforms, and JS engines (32-bit integer
 * arithmetic only). Not cryptographic — it exists for reproducible
 * shuffles/selection, never for security.
 */

export function hashSeed(seed: string | number): number {
  const s = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface SeededRng {
  /** Next float in [0, 1). */
  next(): number;
  /** Next integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number;
}

export function createSeededRng(seed: string | number): SeededRng {
  let state = hashSeed(seed) || 0x9e3779b9;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    nextInt(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) return 0;
      return Math.floor(next() * maxExclusive);
    },
  };
}

/** Deterministic Fisher–Yates shuffle; returns a new array, input untouched. */
export function shuffleWithSeed<T>(items: readonly T[], seed: string | number): T[] {
  const rng = createSeededRng(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
