import { describe, expect, it } from "vitest";
import { grade } from "../../../src/graders/index";
import type { SetMatchSpec } from "../../../src/graders/index";

const faults: SetMatchSpec = {
  kind: "set-match",
  expected: ["no-reranker", "chunk-too-large", "stale-index"],
  allowExtras: false,
};

describe("set-match grader", () => {
  it("passes on the exact set, order irrelevant", () => {
    const r = grade(faults, ["stale-index", "no-reranker", "chunk-too-large"]);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
  });

  it("partial credit fails when minRecall defaults to 1, with counts", () => {
    const r = grade(faults, ["no-reranker", "chunk-too-large"]);
    expect(r.pass).toBe(false);
    expect(r.score01).toBeCloseTo(2 / 3);
    expect(r.feedback[0].key).toBe("set-match.incomplete");
    expect(r.feedback[0].message).toBe("Found 2 of 3. You need 3.");
  });

  it("honours an explicit minRecall below 1", () => {
    const r = grade({ ...faults, minRecall: 0.5 }, ["no-reranker", "chunk-too-large"]);
    expect(r.pass).toBe(true);
    expect(r.score01).toBeCloseTo(2 / 3);
  });

  it("recall exactly at minRecall passes", () => {
    const r = grade({ ...faults, minRecall: 2 / 3 }, ["no-reranker", "stale-index"]);
    expect(r.pass).toBe(true);
  });

  it("extras fail when allowExtras is false", () => {
    const r = grade(faults, ["no-reranker", "chunk-too-large", "stale-index", "imagined-fault"]);
    expect(r.pass).toBe(false);
    expect(r.feedback.some((f) => f.key === "set-match.extras-not-allowed")).toBe(true);
  });

  it("extras pass when allowExtras is true", () => {
    const r = grade({ ...faults, allowExtras: true }, ["no-reranker", "chunk-too-large", "stale-index", "extra"]);
    expect(r.pass).toBe(true);
  });

  it("empty submission fails when expected is non-empty", () => {
    const r = grade(faults, []);
    expect(r.pass).toBe(false);
    expect(r.score01).toBe(0);
  });

  it("empty expected set passes on an empty submission", () => {
    const r = grade({ kind: "set-match", expected: [], allowExtras: false }, []);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
  });

  it("duplicate submissions are de-duplicated", () => {
    const r = grade(faults, ["no-reranker", "no-reranker", "chunk-too-large", "stale-index"]);
    expect(r.pass).toBe(true);
  });

  it("failure feedback never names an expected or submitted item", () => {
    const labelled: SetMatchSpec = {
      ...faults,
      labels: {
        "no-reranker": "No re-ranker in the pipeline",
        "chunk-too-large": "Chunks too large",
        "stale-index": "Stale index",
        "imagined-fault": "Imagined fault",
      },
    };
    const r = grade(labelled, ["no-reranker", "imagined-fault"]);
    expect(r.feedback.map((f) => f.key)).toEqual([
      "set-match.incomplete",
      "set-match.extras-not-allowed",
    ]);
    for (const { message } of r.feedback) {
      for (const [id, label] of Object.entries(labelled.labels ?? {})) {
        expect(message).not.toContain(id);
        expect(message).not.toContain(label);
      }
    }
    expect(r.feedback[1].message).toBe("1 selection does not hold up.");
    expect(grade(faults, ["a", "b"]).feedback[1].message).toBe("2 selections do not hold up.");
  });

  it("states how many were found and how many minRecall needs", () => {
    const five: SetMatchSpec = {
      kind: "set-match",
      expected: ["a", "b", "c", "d", "e"],
      allowExtras: false,
      minRecall: 0.8,
    };
    const { message } = grade(five, ["a", "b"]).feedback[0];
    expect(message).toBe("Found 2 of 5. You need 4.");
    expect(message).not.toContain("find them all");
    // Unset minRecall means every item is needed.
    expect(grade(faults, ["no-reranker"]).feedback[0].message).toBe("Found 1 of 3. You need 3.");
    // Float error must not round the threshold up past the real one.
    const ten = { ...five, expected: "abcdefghij".split(""), minRecall: 0.7 };
    expect(grade(ten, []).feedback[0].message).toBe("Found 0 of 10. You need 7.");
  });

  it("wrong-type submission fails without throwing", () => {
    expect(grade(faults, "no-reranker").pass).toBe(false);
    expect(grade(faults, [1, 2]).pass).toBe(false);
    expect(grade(faults, null).feedback[0].key).toBe("set-match.invalid-submission");
  });
});
