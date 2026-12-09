/**
 * Mission configs — the generalized game-first loop (rebuild Wave 1).
 *
 * The v1.2.2 prototype hard-coded World 1 Level 1: three field orders
 * over the tokenizer lab's emissions, five field notes unlocked by
 * them. This module turns that prototype into a reusable engine:
 *
 *   mission brief → the machine, immediately → field orders (live
 *   micro-goals checked against the trail of lab emissions) → field
 *   notes (the level's teaching text, ≤40 words each) EARNED by the
 *   play they name → the level's own graded challenge as the final
 *   test → the Press Your Seal ritual.
 *
 * A level joins the loop by adding ONE config here — orders are pure
 * checks over the emission trail, notes are data. No player code
 * changes per level; a new LAB KIND needs only a facts reader (the
 * defensive parse below) the first time one of its levels is
 * configured.
 *
 * Contracts untouched, as in the prototype: level JSON and graders,
 * XP awards, the storage shape, the PredictionGate, the lab-state
 * seam. Presentation + pacing only.
 */

import {
  FIELD_NOTES,
  FIELD_ORDERS,
  splitBreaksAWord,
} from "./game-first";

/* ------------------------------------------------------------------ */
/* Facts — the defensive reader for one lab emission                  */
/* ------------------------------------------------------------------ */

/**
 * The union of emission fields mission orders read. Every lab kind
 * emits a plain object; the reader validates field by field and
 * yields null for anything unrecognisable (the mission then simply
 * sees no new facts). Tokenizer-lab emissions carry all of these;
 * the position bench (L3) adds the last three.
 */
export interface MissionFacts {
  text: string;
  tokenizer: string;
  tokenCount: number;
  tokens: string[];
  predictions: Record<string, number>;
  counts: Record<string, number>;
  positionAdded?: boolean;
  sameTokenTwoPositions?: string;
  orderSwapChangesMeaning?: boolean;
}

function numberRecord(value: unknown): Record<string, number> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

export function missionFactsFromLabState(state: unknown): MissionFacts | null {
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
    predictions: numberRecord(o.predictions),
    counts: numberRecord(o.counts),
    positionAdded: typeof o.positionAdded === "boolean" ? o.positionAdded : undefined,
    sameTokenTwoPositions:
      typeof o.sameTokenTwoPositions === "string" ? o.sameTokenTwoPositions : undefined,
    orderSwapChangesMeaning:
      typeof o.orderSwapChangesMeaning === "boolean" ? o.orderSwapChangesMeaning : undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Trail helpers — what counts as the learner's own play              */
/* ------------------------------------------------------------------ */

/**
 * The first emission is the machine's IDLE state (the starter text,
 * tokenized before the learner touches anything). Orders complete
 * only from emissions after that baseline — play the learner caused.
 */
export function playedEmissions(
  trail: readonly MissionFacts[],
): readonly MissionFacts[] {
  return trail.slice(1);
}

/**
 * The merge table an emission really used, for mission purposes.
 * The tokenizer lab emits "demo" while its intent gate is unarmed —
 * the demo engine re-splits the SAME text under the SAME selected
 * table, so a gpt2→demo transition in the trail is the machine
 * idling, not the learner switching tables. Demo emissions carry no
 * table identity (null); only real tables (gpt2 / bert) count.
 */
export function canonTable(f: MissionFacts): string | null {
  return f.tokenizer === "" || f.tokenizer === "demo" ? null : f.tokenizer;
}

/** An emission is the learner's play when it changes the text or the real table. */
function isPlay(baseline: MissionFacts, f: MissionFacts): boolean {
  if (f.text !== baseline.text) return true;
  const a = canonTable(baseline);
  const b = canonTable(f);
  return a !== null && b !== null && a !== b;
}

/** The learner changed the text or switched the merge table. */
export function fedMachine(trail: readonly MissionFacts[]): boolean {
  const baseline = trail[0];
  if (baseline === undefined) return false;
  return playedEmissions(trail).some((f) => isPlay(baseline, f));
}

/** A split the learner's own play produced cut a word into pieces. */
export function brokeAWord(trail: readonly MissionFacts[]): boolean {
  const baseline = trail[0];
  if (baseline === undefined) return false;
  return (
    fedMachine(trail) &&
    playedEmissions(trail).some(
      (f) => isPlay(baseline, f) && splitBreaksAWord(f.text, f.tokens),
    )
  );
}

/* ------------------------------------------------------------------ */
/* Config shape                                                       */
/* ------------------------------------------------------------------ */

export interface MissionOrder {
  id: string;
  title: string;
  instruction: string;
  /**
   * How a RETURN visit restores this order without replaying:
   * "lab" — the engine's labCompleted flag proves the machine was
   * worked, so the order reads complete; "prediction" — the check
   * reads ctx.predictionCommitted, which already includes the saved
   * call. Orders with no honest restore proof omit the field and
   * simply re-earn in play.
   */
  restore?: "lab" | "prediction";
  check: (
    trail: readonly MissionFacts[],
    ctx: { predictionCommitted: boolean },
  ) => boolean;
}

export interface MissionNote {
  id: string;
  title: string;
  /** At most 40 words (test-enforced across every config). */
  body: string;
  /** An order id, "all-orders", or "final-test". */
  unlock: string;
  /** Shown on the locked row: the action that earns this note. */
  earnsFrom: string;
  /** Render the level's own formula (from its concept blocks) here. */
  formula?: boolean;
}

export interface MissionConfig {
  levelId: string;
  briefTitle: string;
  brief: string;
  goalLine: string;
  /** The honest stakes, in the mechanics that already exist. */
  stakesLine: string;
  orders: readonly MissionOrder[];
  notes: readonly MissionNote[];
  finalTestIntro: string;
}

export type MissionGoals = Readonly<Record<string, boolean>>;

export function deriveMissionGoals(
  config: MissionConfig,
  trail: readonly MissionFacts[],
  predictionCommitted: boolean,
): MissionGoals {
  const ctx = { predictionCommitted };
  const goals: Record<string, boolean> = {};
  for (const order of config.orders) goals[order.id] = order.check(trail, ctx);
  return goals;
}

export function missionGoalsDone(config: MissionConfig, goals: MissionGoals): number {
  return config.orders.filter((o) => goals[o.id] === true).length;
}

export function missionNoteUnlocked(
  config: MissionConfig,
  note: MissionNote,
  goals: MissionGoals,
  finalTestAttempted: boolean,
): boolean {
  if (note.unlock === "all-orders") {
    return config.orders.every((o) => goals[o.id] === true);
  }
  if (note.unlock === "final-test") return finalTestAttempted;
  return goals[note.unlock] === true;
}

export function unlockedMissionNotes(
  config: MissionConfig,
  goals: MissionGoals,
  finalTestAttempted: boolean,
): MissionNote[] {
  return config.notes.filter((n) =>
    missionNoteUnlocked(config, n, goals, finalTestAttempted),
  );
}

/* ------------------------------------------------------------------ */
/* World 1, Level 1 — the prototype's mission, as config              */
/* ------------------------------------------------------------------ */

const L1_ORDERS: readonly MissionOrder[] = [
  {
    id: "fed",
    title: FIELD_ORDERS[0].title,
    instruction: FIELD_ORDERS[0].instruction,
    restore: "lab",
    check: (trail) => fedMachine(trail),
  },
  {
    id: "broken",
    title: FIELD_ORDERS[1].title,
    instruction: FIELD_ORDERS[1].instruction,
    restore: "lab",
    check: (trail) => brokeAWord(trail),
  },
  {
    id: "called",
    title: FIELD_ORDERS[2].title,
    instruction: FIELD_ORDERS[2].instruction,
    restore: "prediction",
    check: (_trail, ctx) => ctx.predictionCommitted,
  },
];

const L1_NOTES: readonly MissionNote[] = FIELD_NOTES.map((n) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  unlock: n.unlock,
  earnsFrom: n.earnsFrom,
  formula: n.id === "chain-rule",
}));

const STAKES_LINE =
  "Stakes — hints burn banked XP (10, then 25, then 50), and every attempt is written on your chart. Your survey grade is your best artefact; nothing else moves it.";

const W1_L1: MissionConfig = {
  levelId: "w1-l1",
  briefTitle: "Mission — nobody has checked how it reads",
  brief:
    "The coast's machine talks, but nobody has verified how it reads — its continuations are taken on faith. Your orders: work the machine yourself, call its next move before it makes it, then prove its behaviour in the final test.",
  goalLine:
    "Mission goal — chart Waypoint 1: finish the three field orders, earn the field notes, prove the final test, press your seal.",
  stakesLine: STAKES_LINE,
  orders: L1_ORDERS,
  notes: L1_NOTES,
  finalTestIntro:
    "You have worked the dial and called its move; now run its own rule on its own numbers. This is the survey the mission is graded on.",
};

/* ------------------------------------------------------------------ */
/* World 1, Level 2 — Tokens & Tokenizers (BPE)                       */
/* ------------------------------------------------------------------ */

const W1_L2: MissionConfig = {
  levelId: "w1-l2",
  briefTitle: "Mission — the split is a wager",
  brief:
    "Every text the model reads is cut into pieces first — and this coast takes the Sorting Machine's cuts on faith. Your orders: call a split before you see it, face the difference, then run one text through both merge tables and watch them disagree.",
  goalLine:
    "Mission goal — chart Waypoint 2: finish the three field orders, earn the field notes, prove the final test, press your seal.",
  stakesLine: STAKES_LINE,
  orders: [
    {
      id: "called-split",
      title: "Call a split before you see it",
      instruction:
        "In “Predict, then reveal”, enter your token-count prediction for a test sentence — before revealing anything.",
      check: (trail) => trail.some((f) => Object.keys(f.predictions).length > 0),
    },
    {
      id: "checked-split",
      title: "Face the difference",
      instruction:
        "Reveal the count for a sentence you predicted, and look at the gap between your call and the machine's.",
      check: (trail) => trail.some((f) => Object.keys(f.counts).length > 0),
    },
    {
      id: "two-tables",
      title: "Make the tables disagree",
      instruction:
        "Run one text through both merge tables — GPT-2 (BPE) and BERT (WordPiece) — without changing the text between them.",
      check: (trail) =>
        // One text, two REAL tables: a played emission whose text
        // also appears under a different real merge table somewhere
        // in the trail (the baseline may be the other side of the
        // pair — switching tables on the starter text is the
        // learner's act). Demo emissions carry no table (canonTable).
        playedEmissions(trail).some((a) => {
          const ta = canonTable(a);
          return (
            ta !== null &&
            trail.some((b) => b.text === a.text && canonTable(b) !== null && canonTable(b) !== ta)
          );
        }),
    },
  ],
  notes: [
    {
      id: "tokens-are-pieces",
      title: "Tokens — pieces, not words",
      body: "A token is a piece of text the machine can look up: a whole word, part of a word, or a single character. Your call was a bet on how many pieces the machine would cut.",
      unlock: "called-split",
      earnsFrom: "Call a split before you see it",
    },
    {
      id: "bpe-frequency",
      title: "BPE — frequency made the pieces",
      body: "Byte-pair encoding builds its vocabulary by frequency: strings that often appear together merge into one token, rare strings stay fragmented. The gap between your call and the count is that history, showing.",
      unlock: "checked-split",
      earnsFrom: "Face the difference",
    },
    {
      id: "two-tables-note",
      title: "Two tables, two cuts",
      body: "GPT-2 and BERT cut the same sentence differently because each learned its merge table from its own corpus. A token is never a property of the text alone — it belongs to a tokenizer.",
      unlock: "two-tables",
      earnsFrom: "Make the tables disagree",
    },
    {
      id: "tokens-are-currency",
      title: "Tokens are the unit of account",
      body: "Everything downstream counts tokens, never words: the context window's room, the price of a call, the speed of an answer. Long or rare words are literally more expensive to say.",
      unlock: "all-orders",
      earnsFrom: "Complete all three field orders",
    },
    {
      id: "fixed-vocabulary",
      title: "A closed vocabulary",
      body: "The vocabulary is fixed before training begins — a closed set of pieces the model can ever read or write. Anything outside it must be assembled from pieces, which is why the survey sentence cuts as it does.",
      unlock: "final-test",
      earnsFrom: "Take the final test",
    },
  ],
  finalTestIntro:
    "Count the pieces in the survey sentence the way the lab's GPT-2 table cuts them. The method is in your field notes; the count is yours to stand behind.",
};

/* ------------------------------------------------------------------ */
/* World 1, Level 3 — Embeddings & positional information             */
/* ------------------------------------------------------------------ */

const W1_L3: MissionConfig = {
  levelId: "w1-l3",
  briefTitle: "Mission — one bag of pieces, two meanings",
  brief:
    "Two sentences reach this waypoint carrying the same pieces in a different order — “dog bites man”, “man bites dog”. A reader who cannot tell them apart cannot read. Your orders: work the machine, give its pieces a sense of place, and prove order itself is information.",
  goalLine:
    "Mission goal — chart Waypoint 3: finish the three field orders, earn the field notes, prove the final test, press your seal.",
  stakesLine: STAKES_LINE,
  orders: [
    {
      id: "fed",
      title: "Feed the machine",
      instruction:
        "Change the text in the Sorting Machine — or switch its merge table.",
      restore: "lab",
      check: (trail) => fedMachine(trail),
    },
    {
      id: "position-on",
      title: "Give the pieces a sense of place",
      instruction:
        "On the position bench, switch positional information on — and watch the same word change at two slots.",
      check: (trail) =>
        playedEmissions(trail).some((f) => f.positionAdded === true),
    },
    {
      id: "order-matters",
      title: "Prove that order is information",
      instruction:
        "Reach the bench state where the same token at two positions enters as different vectors, and the swapped sentences come apart.",
      check: (trail) =>
        trail.some(
          (f) =>
            f.sameTokenTwoPositions === "different-vectors" &&
            f.orderSwapChangesMeaning === true,
        ),
    },
  ],
  notes: [
    {
      id: "pieces-become-numbers",
      title: "Pieces become numbers",
      body: "The split is only an address. Each token ID looks up a learned vector — an embedding — and that vector, not the piece of text, is what the model actually computes with.",
      unlock: "fed",
      earnsFrom: "Feed the machine",
    },
    {
      id: "position-added",
      title: "Position is added, not read",
      body: "Nothing inside a token says where it sits. The machine adds a positional signal to each embedding, slot by slot — so the same word at two slots enters as two different vectors.",
      unlock: "position-on",
      earnsFrom: "Give the pieces a sense of place",
    },
    {
      id: "order-is-information",
      title: "Order is information",
      body: "“Dog bites man” and “man bites dog” share every token. With position added, their vector sequences differ — word order survives into the maths, where a position-blind reader sees one identical bag of vectors.",
      unlock: "order-matters",
      earnsFrom: "Prove that order is information",
    },
    {
      id: "learned-geometry",
      title: "Learned, not defined",
      body: "Embeddings are not dictionary definitions. Training nudges every vector until real text scores well, so words used alike drift together — the geometry of the space is a record of usage, not handed-down meaning.",
      unlock: "all-orders",
      earnsFrom: "Complete all three field orders",
    },
    {
      id: "front-door",
      title: "The model's front door",
      body: "Token, then vector, then vector plus place: that is the model's front door. Everything the transformer does afterwards starts from these summed vectors — the final test asks you to set that door exactly right.",
      unlock: "final-test",
      earnsFrom: "Take the final test",
    },
  ],
  finalTestIntro:
    "Set the machine so it can tell the two sentences apart. This survey grades the machine's own state: leave the bench configured so the same token at two positions enters as different vectors.",
};

/* ------------------------------------------------------------------ */
/* Registry                                                           */
/* ------------------------------------------------------------------ */

export const MISSION_CONFIGS: Readonly<Record<string, MissionConfig>> = {
  "w1-l1": W1_L1,
  "w1-l2": W1_L2,
  "w1-l3": W1_L3,
};

export function missionForLevel(levelId: string | undefined): MissionConfig | null {
  if (levelId === undefined) return null;
  return MISSION_CONFIGS[levelId] ?? null;
}
