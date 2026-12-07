import { describe, expect, it } from "vitest";
import { createSeededRng, grade, shuffleWithSeed } from "../../../src/graders/index";
import type { GraderSpec } from "../../../src/graders/index";

describe("grade() entry point", () => {
  it("dispatches every kind", () => {
    const cases: Array<[GraderSpec, unknown, boolean]> = [
      [{ kind: "state-predicate", checks: [{ path: "a", op: "eq", value: 1 }] }, { a: 1 }, true],
      [{ kind: "set-match", expected: ["x"], allowExtras: false }, ["x"], true],
      [{ kind: "sequence-match", expected: ["x"], allowSubstitutions: false }, ["x"], true],
      [{ kind: "numeric", target: 10, tolerancePct: 5, unit: "ms" }, 10, true],
      [{ kind: "multiple-choice", options: ["a", "b"], correctIndex: 0, explanation: "e" }, 0, true],
      [{ kind: "structured-output", jsonSchema: { type: "object" }, semanticChecks: [] }, {}, true],
    ];
    for (const [spec, submission, expected] of cases) {
      expect(grade(spec, submission).pass).toBe(expected);
    }
  });

  it("unknown kind fails safe instead of throwing", () => {
    const bogus = { kind: "essay" } as unknown as GraderSpec;
    const r = grade(bogus, "text");
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("grade.unknown-kind");
  });

  it("malformed spec fails safe", () => {
    expect(grade(null as unknown as GraderSpec, {}).feedback[0].key).toBe("grade.invalid-spec");
    expect(grade(undefined as unknown as GraderSpec, {}).pass).toBe(false);
  });

  it("is deterministic: same inputs, byte-identical results", () => {
    const spec: GraderSpec = {
      kind: "set-match",
      expected: ["a", "b", "c"],
      allowExtras: false,
      seed: 42,
    };
    const r1 = grade(spec, ["a", "c"]);
    const r2 = grade(spec, ["a", "c"]);
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
  });

  it("does not mutate the submission or the spec", () => {
    const spec: GraderSpec = { kind: "set-match", expected: ["a", "b"], allowExtras: false };
    const submission = ["b", "a"];
    const specBefore = JSON.stringify(spec);
    grade(spec, submission);
    expect(submission).toEqual(["b", "a"]);
    expect(JSON.stringify(spec)).toBe(specBefore);
  });
});

describe("seeded RNG", () => {
  it("same seed produces the same stream", () => {
    const a = createSeededRng("quest-42");
    const b = createSeededRng("quest-42");
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it("different seeds produce different streams", () => {
    const a = createSeededRng(1);
    const b = createSeededRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it("next() stays in [0, 1) and nextInt in range", () => {
    const rng = createSeededRng(7);
    for (let i = 0; i < 200; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    const rng2 = createSeededRng(7);
    for (let i = 0; i < 200; i++) {
      const v = rng2.nextInt(6);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(6);
    }
  });

  it("shuffleWithSeed is deterministic and a permutation", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const s1 = shuffleWithSeed(input, "boss-1");
    const s2 = shuffleWithSeed(input, "boss-1");
    expect(s1).toEqual(s2);
    expect([...s1].sort((x, y) => x - y)).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // input untouched
  });
});
