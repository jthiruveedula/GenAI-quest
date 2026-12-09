/**
 * Game-first level variant — pure logic (PROTOTYPE, design review).
 *
 * The shipped player opens with lesson text, buries the lab mid-page,
 * and ends with a challenge that reads as a quiz. This variant flips
 * the order for the levels in GAME_FIRST_LEVEL_IDS: mission brief →
 * the machine, immediately → three field orders (micro-goals) checked
 * off live as the learner plays → field notes (the teaching text)
 * EARNED by playing, revealed only after the experience they name →
 * the same graded challenge, framed as the mission's final test →
 * the same Press Your Seal finish.
 *
 * Everything here is a pure function over the lab's emitted state —
 * the same emission shape the tokenizer lab already produces and the
 * challenge grader already consumes. No grading, XP, or storage
 * contract changes: the variant is presentation + pacing only.
 *
 * Word budget (binding, test-enforced): every field-note body is at
 * most 40 words. Teaching that is earned is also teaching that is
 * short enough to read while your hands are still on the machine.
 */

/**
 * Levels rendered by the game-first (mission) player. Rebuild Wave 1
 * generalized the prototype into the config engine in
 * mission-config.ts — this set and MISSION_CONFIGS' keys are the same
 * list; a level joins the loop by appearing in both.
 */
export const GAME_FIRST_LEVEL_IDS: ReadonlySet<string> = new Set([
  "w1-l1",
  "w1-l2",
  "w1-l3",
]);

export function isGameFirstLevel(levelId: string | undefined): boolean {
  return levelId !== undefined && GAME_FIRST_LEVEL_IDS.has(levelId);
}

/* ------------------------------------------------------------------ */
/* Lab facts — the defensive reader for one lab emission              */
/* ------------------------------------------------------------------ */

/** The slice of a tokenizer-lab emission the mission logic reads. */
export interface LabFacts {
  text: string;
  tokenizer: string;
  tokenCount: number;
  tokens: string[];
}

/**
 * Reads one lab emission defensively (parsePrediction-style): the
 * tokenizer lab emits { text, tokenizer, tokenCount, tokens, … };
 * anything else yields null and the mission simply sees no new facts.
 */
export function factsFromLabState(state: unknown): LabFacts | null {
  if (typeof state !== "object" || state === null) return null;
  const o = state as Record<string, unknown>;
  if (typeof o.text !== "string") return null;
  if (!Array.isArray(o.tokens) || !o.tokens.every((t) => typeof t === "string")) return null;
  return {
    text: o.text,
    tokenizer: typeof o.tokenizer === "string" ? o.tokenizer : "",
    tokenCount:
      typeof o.tokenCount === "number" && Number.isFinite(o.tokenCount)
        ? o.tokenCount
        : o.tokens.length,
    tokens: o.tokens as string[],
  };
}

/** Whitespace-separated word count of a text (0 for blank). */
export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

const EDGE_NOISE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** A word or token core with edge punctuation stripped ("down." → "down"). */
function coreForm(s: string): string {
  return s.trim().replace(EDGE_NOISE, "");
}

/**
 * True when a split cut at least one WORD into pieces — as opposed to
 * merely detaching punctuation ( "down" + "." is one word read whole,
 * not a broken word). A token counts as a fragment when its core is
 * not itself a word of the text but is a proper part of one
 * ("Token" / "ization" inside "Tokenization").
 */
export function splitBreaksAWord(text: string, tokens: readonly string[]): boolean {
  const words = new Set(
    text
      .trim()
      .split(/\s+/)
      .map(coreForm)
      .filter((w) => w !== ""),
  );
  if (words.size === 0) return false;
  for (const token of tokens) {
    const core = coreForm(token);
    if (core === "" || words.has(core)) continue;
    for (const w of words) {
      if (w.includes(core)) return true;
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Field orders — the three micro-goals                               */
/* ------------------------------------------------------------------ */

export interface MicroGoalState {
  /** The learner changed the text or switched the merge table. */
  fed: boolean;
  /** A split on record cut a word into pieces (tokens > words). */
  broken: boolean;
  /** The prediction gate's call is committed (save or this session). */
  called: boolean;
}

export interface FieldOrder {
  id: keyof MicroGoalState;
  title: string;
  instruction: string;
}

export const FIELD_ORDERS: readonly FieldOrder[] = [
  {
    id: "fed",
    title: "Feed the machine",
    instruction: "Change the text in the Sorting Machine — or switch its merge table.",
  },
  {
    id: "broken",
    title: "Break a word it can't read whole",
    instruction: "Feed it a word long or rare enough that the split cuts it into pieces.",
  },
  {
    id: "called",
    title: "Call its next move",
    instruction: "Commit your prediction at the gate — before the machine shows its spread.",
  },
];

/**
 * Derives the micro-goals from the trail of lab emissions.
 *
 * `fed` needs a CHANGE: the first emission is the machine's idle state
 * (the starter text, tokenized before the learner touches anything),
 * so only a later emission whose text or tokenizer differs from that
 * baseline counts as the learner's hand on the machine.
 *
 * `broken` needs that same hand: the starter text already splits into
 * pieces, so the piece test alone would complete the order on load —
 * and counting the idle emission would collapse the first two orders
 * into one the moment the learner types anything. Only emissions
 * AFTER the baseline count: a split the learner's own play produced,
 * which cut a word into pieces (splitBreaksAWord — detached
 * punctuation does not count).
 */
export function deriveMicroGoals(
  facts: readonly LabFacts[],
  predictionCommitted: boolean,
): MicroGoalState {
  const baseline = facts[0];
  const played = baseline === undefined ? [] : facts.slice(1);
  // A "demo" emission is the intent gate idling (the lab re-splits
  // the same text under the same selected table before the real
  // engine loads) — it is not a table switch, and its split is not
  // the learner's play. Play = a text change, or a switch between
  // two REAL tables. (Rebuild Wave 1 found the phantom: on a real
  // trail the idle gpt2→demo transition completed `fed` untouched.)
  const tableOf = (f: LabFacts): string | null =>
    f.tokenizer === "" || f.tokenizer === "demo" ? null : f.tokenizer;
  const isPlay = (f: LabFacts): boolean => {
    if (baseline === undefined) return false;
    if (f.text !== baseline.text) return true;
    const a = tableOf(baseline);
    const b = tableOf(f);
    return a !== null && b !== null && a !== b;
  };
  const fed = baseline !== undefined && played.some(isPlay);
  const broken =
    fed && played.some((f) => isPlay(f) && splitBreaksAWord(f.text, f.tokens));
  return { fed, broken, called: predictionCommitted };
}

export function microGoalsDone(goals: MicroGoalState): number {
  return FIELD_ORDERS.filter((o) => goals[o.id]).length;
}

/* ------------------------------------------------------------------ */
/* Field notes — the teaching text, earned by playing                 */
/* ------------------------------------------------------------------ */

export type NoteUnlock = "fed" | "broken" | "called" | "all-orders" | "final-test";

export interface FieldNote {
  id: string;
  title: string;
  /** At most 40 words (test-enforced). Named AFTER the experience. */
  body: string;
  unlock: NoteUnlock;
  /** Shown on the locked row: the action that earns this note. */
  earnsFrom: string;
}

/**
 * All of L1's concepts, re-cut as notes the play itself earns:
 * tokens → the merge table → the probability dial → the chain rule →
 * training (not a database). The order is the experience order; a note
 * never appears before the moment it describes.
 */
export const FIELD_NOTES: readonly FieldNote[] = [
  {
    id: "tokens",
    title: "Tokens — the only thing it reads",
    body: "That split? Those pieces are tokens — the only thing the machine ever reads or writes. It never sees whole words or meanings directly; every text it handles starts as a string of tokens.",
    unlock: "fed",
    earnsFrom: "Feed the machine",
  },
  {
    id: "merge-table",
    title: "Broken words — the merge table",
    body: "The machine couldn't read that word whole, so its merge table cut it into pieces it knows. The vocabulary is fixed before training: long or rare words cost more tokens than common ones.",
    unlock: "broken",
    earnsFrom: "Break a word it can't read whole",
  },
  {
    id: "dial",
    title: "The dial — a probability machine",
    body: "Your call is on record — now look at the dial. The machine never shows one answer: it spreads probability over every token that could come next. That spread is the whole machine.",
    unlock: "called",
    earnsFrom: "Call its next move",
  },
  {
    id: "chain-rule",
    title: "Sequences multiply",
    body: "One step is a weighted guess; a whole continuation multiplies its steps together. One unlikely token early can sink an entire line — the final test asks you to run this rule on the machine's own numbers.",
    unlock: "all-orders",
    earnsFrom: "Complete all three field orders",
  },
  {
    id: "not-a-database",
    title: "Not a database — a tuned distribution",
    body: "Training never built a lookup table. It tuned billions of parameters until real text scored high — so the machine can continue text it has never seen, and state a falsehood with total confidence.",
    unlock: "final-test",
    earnsFrom: "Take the final test",
  },
];

export function noteUnlocked(
  note: FieldNote,
  goals: MicroGoalState,
  finalTestAttempted: boolean,
): boolean {
  switch (note.unlock) {
    case "fed":
      return goals.fed;
    case "broken":
      return goals.broken;
    case "called":
      return goals.called;
    case "all-orders":
      return goals.fed && goals.broken && goals.called;
    case "final-test":
      return finalTestAttempted;
  }
}

/** The notes earned so far, in teaching order. */
export function unlockedNotes(
  goals: MicroGoalState,
  finalTestAttempted: boolean,
): FieldNote[] {
  return FIELD_NOTES.filter((n) => noteUnlocked(n, goals, finalTestAttempted));
}
