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

  it("partial credit fails when minRecall defaults to 1, with detail", () => {
    const r = grade(faults, ["no-reranker", "chunk-too-large"]);
    expect(r.pass).toBe(false);
    expect(r.score01).toBeCloseTo(2 / 3);
    expect(r.feedback[0].key).toBe("set-match.incomplete");
    expect(r.feedback[0].message).toContain("stale-index");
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

  it("labelled feedback shows labels, not raw ids, for missing items", () => {
    const labelled: SetMatchSpec = {
      ...faults,
      labels: {
        "no-reranker": "No re-ranker in the pipeline",
        "chunk-too-large": "Chunks too large",
        "stale-index": "Stale index",
      },
    };
    const r = grade(labelled, ["no-reranker", "chunk-too-large"]);
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("set-match.incomplete");
    expect(r.feedback[0].message).toContain("Stale index");
    expect(r.feedback[0].message).not.toContain("stale-index");
  });

  it("labelled feedback shows labels for unexpected extras too", () => {
    const labelled: SetMatchSpec = {
      ...faults,
      labels: { "imagined-fault": "Imagined fault" },
    };
    const r = grade(labelled, ["no-reranker", "chunk-too-large", "stale-index", "imagined-fault"]);
    expect(r.pass).toBe(false);
    const fb = r.feedback.find((f) => f.key === "set-match.extras-not-allowed");
    expect(fb?.message).toContain("Imagined fault");
    expect(fb?.message).not.toContain("imagined-fault");
  });

  it("unlabelled items fall back to raw ids in feedback", () => {
    const partial: SetMatchSpec = { ...faults, labels: { "stale-index": "Stale index" } };
    const r = grade(partial, ["no-reranker"]);
    expect(r.pass).toBe(false);
    // Labelled item uses its label; the unlabelled one keeps its id.
    expect(r.feedback[0].message).toContain("Stale index");
    expect(r.feedback[0].message).toContain("chunk-too-large");
    // And with no labels at all, ids are used verbatim (existing behaviour).
    const plain = grade(faults, ["no-reranker"]);
    expect(plain.feedback[0].message).toContain("stale-index");
  });

  it("wrong-type submission fails without throwing", () => {
    expect(grade(faults, "no-reranker").pass).toBe(false);
    expect(grade(faults, [1, 2]).pass).toBe(false);
    expect(grade(faults, null).feedback[0].key).toBe("set-match.invalid-submission");
  });
});
