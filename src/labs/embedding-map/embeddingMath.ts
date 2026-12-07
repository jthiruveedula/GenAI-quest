/**
 * Embedding-map maths — the pure core of the World 3 lab
 * (labType "embedding-map", architecture §9).
 *
 * word-pins (w3-l1): the pins and the query are the level config's own
 * precomputed toy vectors — deterministic data authored in content.
 * Every cosine the lab shows is COMPUTED here from those vectors,
 * never copied from the config's declared readouts; the contract
 * tests assert the two agree, so a config whose declared cosine
 * drifted from its vectors would fail the suite.
 *
 * siamese-pairs (w3-l3): the training stepper interpolates toy
 * sentence pins — a paraphrase pair pulled together, an unrelated
 * pair pushed apart — by normalised lerp over a fixed step count,
 * so every step's cosine is reproducible. The ledger numbers (pair
 * counts) are computed by pairCount(), the same formula the level's
 * challenge grades.
 */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export type Vec2 = readonly [number, number];

export function dot(a: Vec2, b: Vec2): number {
  return a[0] * b[0] + a[1] * b[1];
}

export function norm(a: Vec2): number {
  return Math.sqrt(dot(a, a));
}

/** Cosine similarity — direction agreement, length divided out. */
export function cosine(a: Vec2, b: Vec2): number {
  const d = norm(a) * norm(b);
  return d === 0 ? 0 : dot(a, b) / d;
}

export function scaleVec(a: Vec2, factor: number): Vec2 {
  return [a[0] * factor, a[1] * factor];
}

function asVec2(v: unknown): Vec2 | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const [x, y] = v;
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y)
    ? [x, y]
    : null;
}

/* ------------------------------------------------------------------ */
/* word-pins                                                           */
/* ------------------------------------------------------------------ */

export interface WordPin {
  label: string;
  vector: Vec2;
  /** The cosine the content declares for this pin (checked, not trusted). */
  declaredCosine: number | null;
}

export interface WordPinsConfig {
  queryLabel: string;
  queryVector: Vec2;
  pins: WordPin[];
}

export function parseWordPins(config: Record<string, unknown>): WordPinsConfig {
  const pins: WordPin[] = [];
  if (Array.isArray(config.pins)) {
    for (const p of config.pins) {
      if (!isRecord(p)) continue;
      const vector = asVec2(p.vector);
      const label = typeof p.label === "string" ? p.label : null;
      if (vector && label) {
        pins.push({
          label,
          vector,
          declaredCosine: typeof p.cosineToQuery === "number" ? p.cosineToQuery : null,
        });
      }
    }
  }
  return {
    queryLabel: typeof config.queryLabel === "string" ? config.queryLabel : "the question",
    queryVector: asVec2(config.queryVector) ?? [0, 0],
    pins,
  };
}

/* ------------------------------------------------------------------ */
/* siamese-pairs                                                       */
/* ------------------------------------------------------------------ */

/** Unordered pair count — n × (n − 1) ÷ 2. The challenge's own formula. */
export function pairCount(n: number): number {
  return (n * (n - 1)) / 2;
}

export interface SbertBenchmark {
  sentences: number;
  crossEncoderPairs: number | null;
  crossEncoderHours: number | null;
  sbertEncodings: number | null;
  sbertSeconds: number | null;
}

export function parseBenchmark(config: Record<string, unknown>): SbertBenchmark | null {
  const raw = config.benchmark;
  if (!isRecord(raw)) return null;
  const numOrNull = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const sentences = numOrNull(raw.sentences);
  if (sentences === null) return null;
  return {
    sentences,
    crossEncoderPairs: numOrNull(raw.crossEncoderPairs),
    crossEncoderHours: numOrNull(raw.crossEncoderHours),
    sbertEncodings: numOrNull(raw.sbertEncodings),
    sbertSeconds: numOrNull(raw.sbertSeconds),
  };
}

/**
 * The twin benches' toy sentence pins. One anchor sentence; a
 * paraphrase whose pin training pulls toward the anchor, and an
 * unrelated sentence whose pin training pushes away. Endpoints are
 * authored; every intermediate pin is the normalised lerp, so the
 * whole run is deterministic.
 */
export const SIAMESE_ANCHOR: Vec2 = [1, 0];
export const SIAMESE_PARAPHRASE_START: Vec2 = [0.2, 1];
export const SIAMESE_PARAPHRASE_END: Vec2 = [1, 0.25];
export const SIAMESE_UNRELATED_START: Vec2 = [0.85, 0.53];
export const SIAMESE_UNRELATED_END: Vec2 = [-0.3, 1];
export const SIAMESE_STEPS = 6;

export const SIAMESE_TEXTS = {
  anchor: "The ferry leaves the harbour at dawn.",
  paraphrase: "The boat departs the port at sunrise.",
  unrelated: "The council raised the harbour tax again.",
} as const;

function normalise(v: Vec2): Vec2 {
  const n = norm(v);
  return n === 0 ? [0, 0] : [v[0] / n, v[1] / n];
}

/** Pin position after `step` of `total` training steps (0 = untrained). */
export function siamesePin(start: Vec2, end: Vec2, step: number, total: number = SIAMESE_STEPS): Vec2 {
  const t = total === 0 ? 0 : Math.min(1, Math.max(0, step / total));
  return normalise([start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t]);
}

export function siameseCosines(step: number): { paraphrase: number; unrelated: number } {
  return {
    paraphrase: cosine(SIAMESE_ANCHOR, siamesePin(SIAMESE_PARAPHRASE_START, SIAMESE_PARAPHRASE_END, step)),
    unrelated: cosine(SIAMESE_ANCHOR, siamesePin(SIAMESE_UNRELATED_START, SIAMESE_UNRELATED_END, step)),
  };
}
