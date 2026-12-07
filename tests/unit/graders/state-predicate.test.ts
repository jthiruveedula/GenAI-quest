import { describe, expect, it } from "vitest";
import { grade } from "../../../src/graders/index";
import type { StatePredicateSpec } from "../../../src/graders/index";

const spec: StatePredicateSpec = {
  kind: "state-predicate",
  checks: [
    { path: "chunkSize", op: "eq", value: 512, message: "Chunk size must be 512" },
    { path: "reranker.enabled", op: "eq", value: true, message: "Reranker must be on" },
    { path: "budget.monthlyUsd", op: "lte", value: 100, message: "Stay under budget" },
    { path: "topK", op: "gte", value: 5, message: "Retrieve at least 5" },
    { path: "model.tier", op: "in", value: ["small", "medium"], message: "Pick a small/medium model" },
    { path: "temperature", op: "approx", value: 0.2, tolerance: 0.05, message: "Temperature near 0.2" },
  ],
};

const goodState = {
  chunkSize: 512,
  reranker: { enabled: true },
  budget: { monthlyUsd: 87 },
  topK: 8,
  model: { tier: "small" },
  temperature: 0.24,
};

describe("state-predicate grader", () => {
  it("passes when every check holds", () => {
    const r = grade(spec, goodState);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
    expect(r.checks).toHaveLength(6);
    expect(r.feedback).toHaveLength(0);
  });

  it("fails with per-check detail when one check fails", () => {
    const r = grade(spec, { ...goodState, chunkSize: 1024 });
    expect(r.pass).toBe(false);
    expect(r.checks[0].pass).toBe(false);
    expect(r.checks.slice(1).every((c) => c.pass)).toBe(true);
    expect(r.feedback[0].key).toBe("state-predicate.mismatch");
    expect(r.score01).toBeCloseTo(5 / 6);
  });

  it("approx passes exactly at the tolerance edge", () => {
    const r = grade(spec, { ...goodState, temperature: 0.25 });
    expect(r.checks[5].pass).toBe(true);
    expect(r.pass).toBe(true);
  });

  it("approx fails just outside the tolerance edge", () => {
    const r = grade(spec, { ...goodState, temperature: 0.251 });
    expect(r.checks[5].pass).toBe(false);
    expect(r.feedback.some((f) => f.key === "state-predicate.out-of-tolerance")).toBe(true);
  });

  it("missing path fails that check instead of throwing", () => {
    const { reranker: _dropped, ...rest } = goodState;
    const r = grade(spec, rest);
    expect(r.pass).toBe(false);
    expect(r.checks[1].pass).toBe(false);
    expect(r.feedback.some((f) => f.key === "state-predicate.path-missing")).toBe(true);
  });

  it("empty submission fails every check", () => {
    const r = grade(spec, {});
    expect(r.pass).toBe(false);
    expect(r.score01).toBe(0);
  });

  it("null submission fails without throwing", () => {
    expect(() => grade(spec, null)).not.toThrow();
    expect(grade(spec, null).pass).toBe(false);
  });

  it("gte/lte on a non-number fails as not-a-number", () => {
    const r = grade(spec, { ...goodState, topK: "eight" });
    expect(r.checks[3].pass).toBe(false);
    expect(r.feedback.some((f) => f.key === "state-predicate.not-a-number")).toBe(true);
  });

  it("in accepts a listed value and rejects an unlisted one", () => {
    expect(grade(spec, { ...goodState, model: { tier: "medium" } }).pass).toBe(true);
    const bad = grade(spec, { ...goodState, model: { tier: "large" } });
    expect(bad.pass).toBe(false);
    expect(bad.feedback.some((f) => f.key === "state-predicate.not-in-set")).toBe(true);
  });

  it("empty checks list is a misconfiguration and fails", () => {
    const r = grade({ kind: "state-predicate", checks: [] }, goodState);
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("state-predicate.no-checks");
  });

  it("approx without tolerance in the spec fails that check", () => {
    const noTol: StatePredicateSpec = {
      kind: "state-predicate",
      checks: [{ path: "temperature", op: "approx", value: 0.2, message: "near" }],
    };
    const r = grade(noTol, { temperature: 0.2 });
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("state-predicate.missing-tolerance");
  });
});
