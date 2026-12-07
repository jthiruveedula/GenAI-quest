/**
 * Position demo — the "token-to-vector" bench for World 1 Level 3
 * (content: 03-embeddings-and-position.json, lab mode "token-to-vector").
 *
 * The level's challenge grader (state-predicate) checks three paths in
 * the lab's emitted state:
 *   positionAdded            === true
 *   sameTokenTwoPositions    === "different-vectors"
 *   orderSwapChangesMeaning  === true
 *
 * Those values are NOT parroted from the toggle — they are derived here
 * from actual toy-vector arithmetic the learner can see on the bench:
 * every word gets a deterministic 2-D toy embedding (the content labels
 * these "Toy 2-D teaching vectors"); with positional information ON, a
 * per-position vector is added, so the same word at two positions yields
 * two different input vectors, and the multiset of input vectors for
 * "dog bites man" stops matching the one for "man bites dog" — which is
 * exactly what a position-blind attention layer cannot tell apart.
 *
 * Pure and deterministic: no RNG, no Date, no network.
 */

export interface PositionDemoConfig {
  sentences: string[];
  /** The config's declared target state (what the challenge checks). */
  targetState: Record<string, unknown> | null;
}

export interface SentenceVectors {
  sentence: string;
  tokens: string[];
  /** Input vector per token (embedding, plus positional when on). */
  vectors: [number, number][];
}

export interface PositionDemoResult {
  positionAdded: boolean;
  sameTokenTwoPositions: "different-vectors" | "same-vector";
  orderSwapChangesMeaning: boolean;
  sentences: SentenceVectors[];
  /** The word found at different positions in the two sentences, if any. */
  sharedToken: { token: string; positions: [number, number] } | null;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Deterministic 2-D toy embedding for a word (hash → two values in [-1, 1]). */
export function toyEmbedding(token: string): [number, number] {
  let h = 2166136261; // FNV-1a offset basis
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h >>> 0) % 2001) / 1000 - 1;
  const b = ((Math.imul(h ^ 0x9e3779b9, 16777619) >>> 0) % 2001) / 1000 - 1;
  return [round2(a), round2(b)];
}

/**
 * The positional signal added at a position (0-based). A fixed pattern,
 * unique per position — the bench's stand-in for the sinusoidal family
 * the lesson describes.
 */
export function positionalVector(position: number): [number, number] {
  return [round2(0.6 * Math.sin(position + 1)), round2(0.6 * Math.cos(position + 1))];
}

/** The vector the first block actually processes for a token at a position. */
export function inputVector(token: string, position: number, positionAdded: boolean): [number, number] {
  const [ex, ey] = toyEmbedding(token);
  if (!positionAdded) return [ex, ey];
  const [px, py] = positionalVector(position);
  return [round2(ex + px), round2(ey + py)];
}

const sameVector = (a: [number, number], b: [number, number]): boolean => a[0] === b[0] && a[1] === b[1];

/**
 * Run the bench: tokenize the configured sentences into words, build
 * their input vectors under the learner's switch, and derive the three
 * graded facts from the vectors themselves.
 */
export function computePositionDemo(sentences: string[], positionAdded: boolean): PositionDemoResult {
  const built: SentenceVectors[] = sentences.map((sentence) => {
    const tokens = sentence.split(/\s+/).filter((t) => t.length > 0);
    return {
      sentence,
      tokens,
      vectors: tokens.map((t, i) => inputVector(t, i, positionAdded)),
    };
  });

  // The same word at two different positions (across the sentence pair):
  // compare the input vectors it actually receives in each place.
  let sharedToken: PositionDemoResult["sharedToken"] = null;
  let sameTokenTwoPositions: PositionDemoResult["sameTokenTwoPositions"] = "same-vector";
  outer: for (let s = 0; s < built.length; s++) {
    for (let i = 0; i < built[s].tokens.length; i++) {
      for (let t = 0; t < built.length; t++) {
        for (let j = 0; j < built[t].tokens.length; j++) {
          if (built[s].tokens[i] === built[t].tokens[j] && (s !== t || i !== j) && i !== j) {
            sharedToken = { token: built[s].tokens[i], positions: [i, j] };
            sameTokenTwoPositions = sameVector(built[s].vectors[i], built[t].vectors[j])
              ? "same-vector"
              : "different-vectors";
            break outer;
          }
        }
      }
    }
  }

  // Order swap: a position-blind reader sees a BAG of input vectors.
  // If the two sentences' bags differ, swapping the order changed what
  // the model can work with; identical bags = the swap is invisible.
  let orderSwapChangesMeaning = false;
  if (built.length >= 2) {
    const bag = (sv: SentenceVectors): string =>
      sv.vectors.map((v) => v.join(",")).sort().join("|");
    orderSwapChangesMeaning = bag(built[0]) !== bag(built[1]);
  }

  return { positionAdded, sameTokenTwoPositions, orderSwapChangesMeaning, sentences: built, sharedToken };
}

/** Parse the position-demo config out of a lab's config, if present. */
export function parsePositionDemoConfig(config: Record<string, unknown>): PositionDemoConfig | null {
  const hasTarget = config.targetState !== null && typeof config.targetState === "object";
  if (config.mode !== "token-to-vector" && !hasTarget) return null;
  const sentences = Array.isArray(config.sentences)
    ? config.sentences.filter((s): s is string => typeof s === "string")
    : [];
  if (sentences.length < 2) return null;
  return {
    sentences,
    targetState: hasTarget ? (config.targetState as Record<string, unknown>) : null,
  };
}

/**
 * The state fragment the tokenizer lab merges into its emission when
 * the position bench is present — the exact paths the L3 challenge
 * grader checks, derived from the learner's switch by the maths above.
 */
export function positionDemoState(sentences: string[], positionAdded: boolean): {
  positionAdded: boolean;
  sameTokenTwoPositions: "different-vectors" | "same-vector";
  orderSwapChangesMeaning: boolean;
} {
  const r = computePositionDemo(sentences, positionAdded);
  return {
    positionAdded: r.positionAdded,
    sameTokenTwoPositions: r.sameTokenTwoPositions,
    orderSwapChangesMeaning: r.orderSwapChangesMeaning,
  };
}
