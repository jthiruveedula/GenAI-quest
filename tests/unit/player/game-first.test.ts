/**
 * Game-first tests — the L1 prototype's pinned contract, kept green
 * through the rebuild Wave 1 generalization (the prototype's logic
 * now lives in game-first.ts as the L1 source the mission-config
 * engine reuses; mission-config.test.ts pins the generalized form).
 *
 * The contract: the machine's IDLE state earns nothing; each field
 * order completes only from the learner's own play; field notes
 * unlock strictly in teaching order, only after the experience they
 * name, and every note body fits the 40-word budget. Component tests
 * are SSR smoke in the repo convention — interactive behaviour is
 * covered by the Playwright golden path, which plays this same
 * level end to end.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  deriveMicroGoals,
  factsFromLabState,
  FIELD_NOTES,
  isGameFirstLevel,
  noteUnlocked,
  splitBreaksAWord,
  unlockedNotes,
  wordCount,
  type LabFacts,
} from "../../../src/components/player/game-first";
import {
  FieldNotes,
  FieldOrders,
  MissionBrief,
} from "../../../src/components/player/GameFirstMission";
import { missionForLevel } from "../../../src/components/player/mission-config";

const L1_CONFIG = missionForLevel("w1-l1")!;

const ssr = (node: ReactElement): string =>
  renderToString(node).replace(/<!-- -->/g, "");

/** The starter emission: the machine idling on its authored text. */
const idle: LabFacts = {
  text: "Tokenization is not the same as splitting words!",
  tokenizer: "gpt2",
  tokenCount: 10,
  tokens: ["Token", "ization", " is", " not", " the", " same", " as", " splitting", " words", "!"],
};

/** The learner typed a fresh sentence the machine reads word-by-word. */
const typedWholeWords: LabFacts = {
  text: "The cat sat down.",
  tokenizer: "gpt2",
  tokenCount: 5,
  tokens: ["The", " cat", " sat", " down", "."],
};

/** The learner fed it a word the machine cannot read whole. */
const typedBreaking: LabFacts = {
  text: "Antidisestablishmentarianism baffles the machine",
  tokenizer: "gpt2",
  tokenCount: 9,
  tokens: ["Ant", "idis", "establish", "ment", "arian", "ism", " baffles", " the", " machine"],
};

describe("feature flag", () => {
  it("flags World 1 Levels 1-3 (rebuild Wave 1's mission scope)", () => {
    expect(isGameFirstLevel("w1-l1")).toBe(true);
    expect(isGameFirstLevel("w1-l2")).toBe(true);
    expect(isGameFirstLevel("w1-l3")).toBe(true);
    expect(isGameFirstLevel("w1-l4")).toBe(false);
    expect(isGameFirstLevel("w4-l1")).toBe(false);
    expect(isGameFirstLevel(undefined)).toBe(false);
  });
});

describe("factsFromLabState", () => {
  it("reads a tokenizer-shaped emission and rejects anything else", () => {
    expect(factsFromLabState({ ...idle, predictions: {}, counts: {} })).toEqual(idle);
    expect(factsFromLabState(null)).toBeNull();
    expect(factsFromLabState("state")).toBeNull();
    expect(factsFromLabState({ text: 42, tokens: [] })).toBeNull();
    expect(factsFromLabState({ text: "x", tokens: ["a", 1] })).toBeNull();
  });
});

describe("deriveMicroGoals — the field orders", () => {
  it("the machine's idle state earns nothing", () => {
    expect(deriveMicroGoals([], false)).toEqual({ fed: false, broken: false, called: false });
    expect(deriveMicroGoals([idle], false)).toEqual({ fed: false, broken: false, called: false });
  });

  it("feeding the machine (a changed text) completes the first order only", () => {
    const goals = deriveMicroGoals([idle, typedWholeWords], false);
    expect(goals.fed).toBe(true);
    // The extra token is detached punctuation ("down" + "."), not a
    // broken word: the typed sentence's split cuts no word into pieces.
    expect(goals.broken).toBe(false);
    expect(goals.called).toBe(false);
  });

  it("switching the merge table also counts as feeding the machine", () => {
    const bert = { ...idle, tokenizer: "bert" };
    expect(deriveMicroGoals([idle, bert], false).fed).toBe(true);
  });

  it("a split that cuts a word into pieces completes the second order", () => {
    const goals = deriveMicroGoals([idle, typedBreaking], false);
    expect(goals.fed).toBe(true);
    expect(goals.broken).toBe(true);
  });

  it("a committed call completes the third order, independent of the machine", () => {
    expect(deriveMicroGoals([idle], true).called).toBe(true);
    expect(deriveMicroGoals([], true)).toEqual({ fed: false, broken: false, called: true });
  });
});

describe("field notes — budget and coverage", () => {
  it("every note body fits the 40-word budget", () => {
    for (const note of FIELD_NOTES) {
      expect(wordCount(note.body), note.id).toBeLessThanOrEqual(40);
    }
  });

  it("the five notes carry all of Level 1's concepts", () => {
    const all = FIELD_NOTES.map((n) => `${n.title} ${n.body}`).join(" ");
    expect(all).toMatch(/tokens/i);
    expect(all).toMatch(/merge table/i);
    expect(all).toMatch(/probability/i);
    expect(all).toMatch(/multipl/i);
    expect(all).toMatch(/lookup table|database/i);
    expect(all).toMatch(/parameters/i);
  });
});

describe("field notes — reveal order", () => {
  const none = { fed: false, broken: false, called: false };

  it("nothing is revealed before any play", () => {
    expect(unlockedNotes(none, false)).toEqual([]);
  });

  it("notes unlock strictly in teaching order as the orders complete", () => {
    expect(unlockedNotes({ ...none, fed: true }, false).map((n) => n.id)).toEqual(["tokens"]);
    expect(
      unlockedNotes({ ...none, fed: true, broken: true }, false).map((n) => n.id),
    ).toEqual(["tokens", "merge-table"]);
    expect(
      unlockedNotes({ fed: true, broken: true, called: true }, false).map((n) => n.id),
    ).toEqual(["tokens", "merge-table", "dial", "chain-rule"]);
    expect(
      unlockedNotes({ fed: true, broken: true, called: true }, true).map((n) => n.id),
    ).toEqual(["tokens", "merge-table", "dial", "chain-rule", "not-a-database"]);
  });

  it("the chain-rule note waits for all three orders, not any one", () => {
    const chain = FIELD_NOTES.find((n) => n.id === "chain-rule")!;
    expect(noteUnlocked(chain, { fed: true, broken: true, called: false }, false)).toBe(false);
    expect(noteUnlocked(chain, { fed: true, broken: true, called: true }, false)).toBe(true);
  });
});

describe("splitBreaksAWord", () => {
  it("detached punctuation is not a broken word; a cut word is", () => {
    expect(splitBreaksAWord("The cat sat down.", ["The", " cat", " sat", " down", "."])).toBe(false);
    expect(splitBreaksAWord("Tokenization is fun", ["Token", "ization", " is", " fun"])).toBe(true);
    expect(splitBreaksAWord("Hello world", ["Hello", " world"])).toBe(false);
    expect(splitBreaksAWord("", [])).toBe(false);
  });
});

describe("mission chrome (SSR smoke)", () => {
  const none = { fed: false, broken: false, called: false };

  it("the brief carries the mission goal and a live 0/3 · 0/5 readout", () => {
    const html = ssr(
      createElement(MissionBrief, { config: L1_CONFIG, goals: none, finalTest: "not-taken" }),
    );
    expect(html).toContain("Mission goal — chart Waypoint 1");
    expect(html).toContain("Field orders 0/3");
    expect(html).toContain("Field notes 0/5");
    expect(html).toContain("Final test:");
  });

  it("the readout moves with the derived state", () => {
    const html = ssr(
      createElement(MissionBrief, {
        config: L1_CONFIG,
        goals: { fed: true, broken: true, called: true },
        finalTest: "proved",
      }),
    );
    expect(html).toContain("Field orders 3/3");
    expect(html).toContain("Field notes 5/5");
    expect(html).toContain("proved ✓");
  });

  it("field orders list all three missions, unchecked on arrival", () => {
    const html = ssr(createElement(FieldOrders, { config: L1_CONFIG, goals: none }));
    expect(html).toContain("Feed the machine");
    expect(html).toContain("Break a word it can");
    expect(html).toContain("Call its next move");
    expect(html).not.toContain("Order complete.");
  });

  it("locked notes never leak their text; earned notes render in order", () => {
    const locked = ssr(
      createElement(FieldNotes, { config: L1_CONFIG, goals: none, finalTestAttempted: false }),
    );
    expect(locked).toContain("Field note 1 — not yet earned");
    expect(locked).not.toContain("Those pieces are tokens");
    expect(locked).not.toContain("lookup table");

    const earned = ssr(
      createElement(FieldNotes, {
        config: L1_CONFIG,
        goals: { fed: true, broken: false, called: false },
        finalTestAttempted: false,
      }),
    );
    expect(earned).toContain("Those pieces are tokens");
    expect(earned).not.toContain("merge table cut it");
    expect(earned.indexOf("Field note 1")).toBeLessThan(earned.indexOf("Field note 2"));
  });
});
