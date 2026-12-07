import { describe, expect, it } from "vitest";
import { grade } from "../../../src/graders/index";
import type { SequenceMatchSpec } from "../../../src/graders/index";

const trace: SequenceMatchSpec = {
  kind: "sequence-match",
  expected: ["thought", "action", "observation", "thought", "action", "final"],
  allowSubstitutions: false,
};

describe("sequence-match grader", () => {
  it("passes on the exact ordered sequence", () => {
    const r = grade(trace, [...trace.expected]);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
  });

  it("is order-sensitive: same items, wrong order fails", () => {
    const r = grade(trace, ["action", "thought", "observation", "thought", "action", "final"]);
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("sequence-match.order-mismatch");
    expect(r.checks[0].message).toContain("step 1");
  });

  it("a missing step fails and names the divergence", () => {
    const r = grade(trace, ["thought", "action", "observation", "thought", "action"]);
    expect(r.pass).toBe(false);
    expect(r.checks[0].message).toContain("step 6");
  });

  it("an extra step fails", () => {
    const r = grade(trace, [...trace.expected, "bonus"]);
    expect(r.pass).toBe(false);
  });

  it("empty submission fails", () => {
    const r = grade(trace, []);
    expect(r.pass).toBe(false);
    expect(r.score01).toBe(0);
  });

  it("empty expected and empty submission: no steps to get wrong still fails safe on shape", () => {
    // Exact match of two empty sequences is a pass-by-equality edge:
    // gradeSequenceMatch marks exact=true; assert the documented behaviour.
    const r = grade({ kind: "sequence-match", expected: [], allowSubstitutions: false }, []);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
  });

  it("score01 uses LCS fraction when substitutions are not allowed", () => {
    const r = grade(trace, ["thought", "observation", "thought", "action", "final"]);
    expect(r.pass).toBe(false);
    // LCS of submission vs expected = thought, observation? no — expected order:
    // thought, action, observation, thought, action, final; common subsequence
    // thought, thought, action, final = 4 of 6.
    expect(r.score01).toBeCloseTo(4 / 6);
  });

  it("score01 uses position-wise fraction when substitutions are allowed", () => {
    const spec: SequenceMatchSpec = { ...trace, allowSubstitutions: true };
    const r = grade(spec, ["thought", "action", "observation", "thought", "wrong", "final"]);
    expect(r.pass).toBe(false); // pass still requires exact order+items (documented ambiguity)
    expect(r.score01).toBeCloseTo(5 / 6);
  });

  it("wrong-type submission fails without throwing", () => {
    expect(grade(trace, "thought,action").pass).toBe(false);
    expect(grade(trace, [1, 2, 3]).feedback[0].key).toBe("sequence-match.invalid-submission");
    expect(grade(trace, undefined).pass).toBe(false);
  });
});
