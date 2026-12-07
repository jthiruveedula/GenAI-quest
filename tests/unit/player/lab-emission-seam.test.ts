/**
 * Regression test for the P0 lab-emission loop (Playwright M1-T11
 * finding: navigating into a level page flooded React "Maximum
 * update depth exceeded" (#185); the route changed but the old DOM
 * never gave way).
 *
 * The seam, reproduced faithfully: a lab builds a FRESH state object
 * on every emission and a consumer stores it / re-renders on every
 * emission. Before the fix, the player's callback was rebuilt per
 * render and sat in the labs' effect deps, so emission → render →
 * new callback → emission, unbounded. The fix guards both sides
 * (src/labs/shared/emit-guard.ts):
 * - lab side: `createLabEmitGate` (via `useLabEmit`) drops an
 *   emission whose serialisation matches the previous one;
 * - player side: the stored state is only replaced when
 *   `labStatesEqual` says the emission actually changed.
 *
 * Repo convention is Vitest in node env (no DOM), so the harness
 * drives the REAL guard functions with the exact flood the bug
 * produced — a thousand freshly-built, deep-equal state objects —
 * and asserts delivery/state-transition counts stay bounded at 1.
 * Source pins then lock the wiring in the four seam files (the same
 * pin style as the Header spring drift test and the motion gate).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createLabEmitGate,
  labStatesEqual,
  serialiseLabState,
} from "../../../src/labs/shared/emit-guard";

/** A tokenizer-shaped state, freshly built on every call — as the lab builds it. */
function freshTokenizerState(tokenCount = 7): Record<string, unknown> {
  return {
    text: "Hello tokens",
    tokenizer: "gpt2",
    tokenCount,
    tokens: ["Hello", " tokens"],
    predictions: { t1: 2 },
    counts: {},
  };
}

describe("lab emission seam — the flood stays bounded", () => {
  it("lab side: 1000 freshly-built identical emissions deliver exactly once", () => {
    const delivered: unknown[] = [];
    const emit = createLabEmitGate((s) => delivered.push(s));
    for (let i = 0; i < 1000; i++) emit(freshTokenizerState());
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toEqual(freshTokenizerState());
  });

  it("lab side: real changes deliver once each; a change back re-delivers", () => {
    const delivered: unknown[] = [];
    const emit = createLabEmitGate((s) => delivered.push(s));
    emit(freshTokenizerState(7));
    emit(freshTokenizerState(7));
    emit(freshTokenizerState(9));
    emit(freshTokenizerState(9));
    emit(freshTokenizerState(7));
    expect(delivered.map((s) => (s as { tokenCount: number }).tokenCount)).toEqual([7, 9, 7]);
  });

  it("player side: the equality-guarded store transitions once under the flood", () => {
    // The player's functional update, verbatim in shape:
    //   setLabState((prev) => (labStatesEqual(prev, next) ? prev : next))
    let stored: unknown;
    let transitions = 0;
    const receive = (next: unknown) => {
      const nextStored = labStatesEqual(stored, next) ? stored : next;
      if (nextStored !== stored) transitions++;
      stored = nextStored;
    };
    for (let i = 0; i < 1000; i++) receive(freshTokenizerState());
    expect(transitions).toBe(1);
    // A genuinely changed emission still lands, exactly once.
    receive(freshTokenizerState(9));
    receive(freshTokenizerState(9));
    expect(transitions).toBe(2);
    expect((stored as { tokenCount: number }).tokenCount).toBe(9);
  });

  it("both guards together: flood in, one delivery, one transition", () => {
    let stored: unknown;
    let transitions = 0;
    const emit = createLabEmitGate((next) => {
      const nextStored = labStatesEqual(stored, next) ? stored : next;
      if (nextStored !== stored) transitions++;
      stored = nextStored;
    });
    for (let i = 0; i < 1000; i++) emit(freshTokenizerState());
    expect(transitions).toBe(1);
  });
});

describe("labStatesEqual / serialiseLabState", () => {
  it("identical reference is equal; undefined only equals itself", () => {
    const s = freshTokenizerState();
    expect(labStatesEqual(s, s)).toBe(true);
    expect(labStatesEqual(undefined, undefined)).toBe(true);
    expect(labStatesEqual(undefined, s)).toBe(false);
    expect(labStatesEqual(s, undefined)).toBe(false);
  });

  it("fresh deep-equal objects are equal; differing values are not", () => {
    expect(labStatesEqual(freshTokenizerState(), freshTokenizerState())).toBe(true);
    expect(labStatesEqual(freshTokenizerState(7), freshTokenizerState(8))).toBe(false);
    expect(labStatesEqual({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
    expect(labStatesEqual(null, {})).toBe(false);
  });

  it("serialisation is stable for same-shaped states", () => {
    expect(serialiseLabState(freshTokenizerState())).toBe(
      serialiseLabState(freshTokenizerState()),
    );
  });
});

describe("seam wiring pins (source)", () => {
  const read = (rel: string) =>
    readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");

  it.each([
    ["src/labs/tokenizer/TokenizerLab.tsx"],
    ["src/labs/sampling/SamplingLab.tsx"],
  ])("%s emits through useLabEmit and never keys an effect on the consumer callback", (rel) => {
    const src = read(rel);
    expect(src).toContain("useLabEmit(onStateChange)");
    expect(src).not.toContain("[onStateChange,");
    expect(src).not.toContain("onStateChange?.(");
  });

  it("the level player holds a stable, equality-guarded handleLabState", () => {
    const src = read("src/pages/LevelPlayerPage.tsx");
    expect(src).toContain("const handleLabState = useCallback(");
    expect(src).toContain("labStatesEqual(prev, next) ? prev : next");
    expect(src).not.toContain("setLabState(next);");
  });

  it("Level 0 consumes the lab through a stable guarded callback, not an inline arrow", () => {
    const src = read("src/features/level0/LevelZero.tsx");
    expect(src).toContain("const handleEmission = useCallback(");
    expect(src).toContain("onStateChange={handleEmission}");
    expect(src).not.toContain("onStateChange={(s) =>");
  });
});
