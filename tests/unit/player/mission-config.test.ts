/**
 * Mission-config tests (rebuild Wave 1) — the generalized game loop.
 *
 * Pinned contracts:
 * - The registry and the route flag are the same list of levels.
 * - Every config is well-formed: 3 field orders, 5 field notes, each
 *   note ≤40 words, every note's unlock pointing at a real order (or
 *   the all-orders / final-test sentinels), and the notes covering
 *   the level's declared concepts (content JSON) by keyword.
 * - Every order is COMPLETABLE from a scripted trail of lab facts —
 *   and is NOT complete on the machine's idle emission alone.
 * - L1's config reproduces the prototype's deriveMicroGoals exactly.
 * - Locked notes never leak their bodies in the rendered chrome.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  deriveMicroGoals,
  isGameFirstLevel,
  wordCount,
  type LabFacts,
} from "../../../src/components/player/game-first";
import {
  deriveMissionGoals,
  MISSION_CONFIGS,
  missionFactsFromLabState,
  missionForLevel,
  missionNoteUnlocked,
  type MissionFacts,
} from "../../../src/components/player/mission-config";
import { FieldNotes } from "../../../src/components/player/GameFirstMission";

const ssr = (node: ReactElement): string =>
  renderToString(node).replace(/<!-- -->/g, "");

const facts = (over: Partial<MissionFacts>): MissionFacts => ({
  text: "Tokenization is not the same as splitting words!",
  tokenizer: "gpt2",
  tokenCount: 10,
  tokens: ["Token", "ization", " is", " not", " the", " same", " as", " splitting", " words", "!"],
  predictions: {},
  counts: {},
  ...over,
});

const idle = facts({});
const CONFIGS = Object.values(MISSION_CONFIGS);

describe("registry", () => {
  it("covers exactly the flagged levels", () => {
    for (const id of Object.keys(MISSION_CONFIGS)) {
      expect(isGameFirstLevel(id), id).toBe(true);
    }
    expect(missionForLevel("w1-l4")).toBeNull();
    expect(missionForLevel(undefined)).toBeNull();
  });

  it("every config is well-formed", () => {
    for (const config of CONFIGS) {
      expect(config.orders.length, config.levelId).toBe(3);
      expect(config.notes.length, config.levelId).toBe(5);
      const orderIds = new Set(config.orders.map((o) => o.id));
      expect(orderIds.size, config.levelId).toBe(3);
      for (const note of config.notes) {
        expect(wordCount(note.body), `${config.levelId}/${note.id}`).toBeLessThanOrEqual(40);
        expect(
          orderIds.has(note.unlock) ||
            note.unlock === "all-orders" ||
            note.unlock === "final-test",
          `${config.levelId}/${note.id} unlock`,
        ).toBe(true);
        expect(note.earnsFrom.length, `${config.levelId}/${note.id}`).toBeGreaterThan(0);
      }
    }
  });

  it("notes cover each level's declared concepts", () => {
    const coverage: Record<string, RegExp[]> = {
      "w1-l1": [/tokens/i, /merge table/i, /probability/i, /multipl/i, /parameters/i],
      "w1-l2": [/token/i, /byte-pair|bpe/i, /merge table/i, /context window/i, /vocabulary/i],
      "w1-l3": [/embedding/i, /positional/i, /order/i, /vector/i, /transformer/i],
    };
    for (const config of CONFIGS) {
      const all = config.notes.map((n) => `${n.title} ${n.body}`).join(" ");
      for (const pattern of coverage[config.levelId] ?? []) {
        expect(all, `${config.levelId} ${pattern}`).toMatch(pattern);
      }
    }
  });
});

describe("missionFactsFromLabState", () => {
  it("reads the full tokenizer emission incl. bench fields", () => {
    const f = missionFactsFromLabState({
      text: "dog bites man",
      tokenizer: "gpt2",
      tokenCount: 3,
      tokens: ["dog", " bites", " man"],
      predictions: { "ex-1": 4 },
      counts: { "ex-1": 4 },
      positionAdded: true,
      sameTokenTwoPositions: "different-vectors",
      orderSwapChangesMeaning: true,
    });
    expect(f?.predictions).toEqual({ "ex-1": 4 });
    expect(f?.counts).toEqual({ "ex-1": 4 });
    expect(f?.positionAdded).toBe(true);
    expect(f?.sameTokenTwoPositions).toBe("different-vectors");
    expect(f?.orderSwapChangesMeaning).toBe(true);
  });

  it("rejects junk and drops non-numeric prediction values", () => {
    expect(missionFactsFromLabState(null)).toBeNull();
    expect(missionFactsFromLabState({ text: 1, tokens: [] })).toBeNull();
    const f = missionFactsFromLabState({
      text: "x",
      tokens: ["x"],
      predictions: { a: "nope", b: 2 },
    });
    expect(f?.predictions).toEqual({ b: 2 });
  });
});

describe("L1 config — prototype equivalence", () => {
  const config = missionForLevel("w1-l1")!;
  const toFacts = (f: LabFacts): MissionFacts => ({ ...f, predictions: {}, counts: {} });
  const trails: Array<[string, LabFacts[], boolean]> = [
    ["empty", [], false],
    ["idle only", [idle], false],
    [
      "typed whole words",
      [
        idle,
        {
          text: "The cat sat down.",
          tokenizer: "gpt2",
          tokenCount: 5,
          tokens: ["The", " cat", " sat", " down", "."],
        },
      ],
      false,
    ],
    [
      "typed breaking",
      [
        idle,
        {
          text: "Antidisestablishmentarianism baffles the machine",
          tokenizer: "gpt2",
          tokenCount: 9,
          tokens: ["Ant", "idis", "establish", "ment", "arian", "ism", " baffles", " the", " machine"],
        },
      ],
      true,
    ],
  ];
  for (const [name, trail, pred] of trails) {
    it(`matches deriveMicroGoals on: ${name}`, () => {
      const proto = deriveMicroGoals(trail, pred);
      const mine = deriveMissionGoals(config, trail.map(toFacts), pred);
      expect(mine).toEqual({ fed: proto.fed, broken: proto.broken, called: proto.called });
    });
  }
});

describe("demo emissions — the machine idling earns nothing", () => {
  // The real lab trail opens [selected-table emission, demo
  // re-split of the same text, real split]: the demo step is the
  // intent gate, not play. (Found by the Wave 1 e2e: the shipped
  // prototype's L2 orders phantom-completed on load.)
  const demoIdle = facts({ tokenizer: "demo" });

  it("L1: a gpt2→demo transition completes no order", () => {
    const config = missionForLevel("w1-l1")!;
    expect(deriveMissionGoals(config, [idle, demoIdle], false)).toEqual({
      fed: false,
      broken: false,
      called: false,
    });
  });

  it("L2: demo is not the second table", () => {
    const config = missionForLevel("w1-l2")!;
    expect(deriveMissionGoals(config, [idle, demoIdle], false)["two-tables"]).toBe(false);
    // …but a REAL second table on the same text is.
    const real = [idle, demoIdle, facts({ tokenizer: "bert" })];
    expect(deriveMissionGoals(config, real, false)["two-tables"]).toBe(true);
  });

  it("the prototype's deriveMicroGoals agrees on the phantom trail", () => {
    const trail: LabFacts[] = [
      { text: idle.text, tokenizer: "gpt2", tokenCount: 10, tokens: idle.tokens },
      { text: idle.text, tokenizer: "demo", tokenCount: 10, tokens: idle.tokens },
    ];
    expect(deriveMicroGoals(trail, false)).toEqual({
      fed: false,
      broken: false,
      called: false,
    });
  });
});

describe("L2 orders — predict the split", () => {
  const config = missionForLevel("w1-l2")!;

  it("the idle machine earns nothing", () => {
    expect(deriveMissionGoals(config, [idle], false)).toEqual({
      "called-split": false,
      "checked-split": false,
      "two-tables": false,
    });
  });

  it("a prediction completes the first order only", () => {
    const trail = [idle, facts({ predictions: { "ex-1": 4 } })];
    const goals = deriveMissionGoals(config, trail, false);
    expect(goals["called-split"]).toBe(true);
    expect(goals["checked-split"]).toBe(false);
  });

  it("a revealed count completes the second order", () => {
    const trail = [idle, facts({ predictions: { "ex-1": 4 }, counts: { "ex-1": 4 } })];
    expect(deriveMissionGoals(config, trail, false)["checked-split"]).toBe(true);
  });

  it("the same text under both tables completes the third order", () => {
    const trail = [idle, facts({ tokenizer: "bert" })];
    expect(deriveMissionGoals(config, trail, false)["two-tables"]).toBe(true);
  });

  it("a different text under the other table does not", () => {
    const trail = [idle, facts({ tokenizer: "bert", text: "Something else entirely" })];
    expect(deriveMissionGoals(config, trail, false)["two-tables"]).toBe(false);
  });
});

describe("L3 orders — the position bench", () => {
  const config = missionForLevel("w1-l3")!;
  const benchOff = facts({
    text: "dog bites man",
    tokens: ["dog", " bites", " man"],
    tokenCount: 3,
    positionAdded: false,
    sameTokenTwoPositions: "same-vector",
    orderSwapChangesMeaning: false,
  });
  const benchOn = facts({
    ...benchOff,
    positionAdded: true,
    sameTokenTwoPositions: "different-vectors",
    orderSwapChangesMeaning: true,
  });

  it("the idle bench earns nothing", () => {
    expect(deriveMissionGoals(config, [benchOff], false)).toEqual({
      fed: false,
      "position-on": false,
      "order-matters": false,
    });
  });

  it("feeding the machine completes the first order only", () => {
    const trail = [benchOff, facts({ ...benchOff, text: "man bites dog" })];
    const goals = deriveMissionGoals(config, trail, false);
    expect(goals.fed).toBe(true);
    expect(goals["position-on"]).toBe(false);
  });

  it("switching position on completes the bench orders", () => {
    const goals = deriveMissionGoals(config, [benchOff, benchOn], false);
    expect(goals["position-on"]).toBe(true);
    expect(goals["order-matters"]).toBe(true);
  });
});

describe("note unlock sentinels", () => {
  it("all-orders waits for every order; final-test waits for an attempt", () => {
    const config = missionForLevel("w1-l2")!;
    const all = config.notes.find((n) => n.unlock === "all-orders")!;
    const last = config.notes.find((n) => n.unlock === "final-test")!;
    const partial = { "called-split": true, "checked-split": true, "two-tables": false };
    const full = { "called-split": true, "checked-split": true, "two-tables": true };
    expect(missionNoteUnlocked(config, all, partial, false)).toBe(false);
    expect(missionNoteUnlocked(config, all, full, false)).toBe(true);
    expect(missionNoteUnlocked(config, last, full, false)).toBe(false);
    expect(missionNoteUnlocked(config, last, full, true)).toBe(true);
  });

  it("locked L3 notes never leak in the chrome", () => {
    const config = missionForLevel("w1-l3")!;
    const html = ssr(
      createElement(FieldNotes, {
        config,
        goals: { fed: false, "position-on": false, "order-matters": false },
        finalTestAttempted: false,
      }),
    );
    expect(html).toContain("Field note 1 — not yet earned");
    expect(html).not.toContain("looks up a learned vector");
    expect(html).not.toContain("positional signal");
  });
});
