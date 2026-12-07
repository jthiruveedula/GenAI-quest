import { describe, expect, it } from "vitest";
import { grade } from "../../../src/graders/index";
import type { MultipleChoiceSpec } from "../../../src/graders/index";

const q: MultipleChoiceSpec = {
  kind: "multiple-choice",
  options: ["A token is a whole word", "A token is a sub-word unit from a fixed vocabulary", "A token is a file"],
  correctIndex: 1,
  explanation: "Tokens are sub-word units produced by a tokenizer over a fixed vocabulary.",
};

describe("multiple-choice grader", () => {
  it("passes on the correct index", () => {
    const r = grade(q, 1);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
    expect(r.feedback[0].key).toBe("multiple-choice.correct");
    expect(r.feedback[0].message).toBe(q.explanation);
  });

  it("fails on a wrong index and returns the explanation", () => {
    const r = grade(q, 0);
    expect(r.pass).toBe(false);
    expect(r.score01).toBe(0);
    expect(r.feedback[0].key).toBe("multiple-choice.incorrect");
    expect(r.feedback[0].message).toBe(q.explanation);
  });

  it("accepts the { selectedIndex } submission shape", () => {
    expect(grade(q, { selectedIndex: 1 }).pass).toBe(true);
    expect(grade(q, { selectedIndex: 2 }).pass).toBe(false);
  });

  it("out-of-range and non-integer selections fail as invalid submissions", () => {
    expect(grade(q, 3).feedback[0].key).toBe("multiple-choice.invalid-submission");
    expect(grade(q, -1).pass).toBe(false);
    expect(grade(q, 1.5).pass).toBe(false);
  });

  it("empty / wrong-type submissions fail without throwing", () => {
    expect(grade(q, undefined).pass).toBe(false);
    expect(grade(q, "1").pass).toBe(false);
    expect(grade(q, null).pass).toBe(false);
  });

  it("an out-of-range correctIndex in the spec fails safe", () => {
    const bad: MultipleChoiceSpec = { ...q, correctIndex: 9 };
    const r = grade(bad, 1);
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("multiple-choice.invalid-spec");
  });
});
