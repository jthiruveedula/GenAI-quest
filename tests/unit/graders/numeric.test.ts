import { describe, expect, it } from "vitest";
import { grade } from "../../../src/graders/index";
import type { NumericSpec } from "../../../src/graders/index";

const cost: NumericSpec = { kind: "numeric", target: 200, tolerancePct: 10, unit: "USD" };

describe("numeric grader", () => {
  it("passes at the exact target", () => {
    const r = grade(cost, 200);
    expect(r.pass).toBe(true);
    expect(r.score01).toBe(1);
  });

  it("passes inside the tolerance band", () => {
    expect(grade(cost, 215).pass).toBe(true);
    expect(grade(cost, 185).pass).toBe(true);
  });

  it("passes exactly at the tolerance edge (inclusive)", () => {
    expect(grade(cost, 220).pass).toBe(true);
    expect(grade(cost, 180).pass).toBe(true);
  });

  it("fails just outside the tolerance edge", () => {
    const r = grade(cost, 220.01);
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("numeric.out-of-tolerance");
    expect(grade(cost, 179.99).pass).toBe(false);
  });

  it("a miss gives direction and coarse size, never the target or the difference", () => {
    const spec: NumericSpec = { kind: "numeric", target: 802, tolerancePct: 1, unit: "tokens" };
    const cases: [number, string][] = [
      [815, "Your estimate is too high, but close."],
      [790, "Your estimate is too low, but close."],
      [1600, "Your estimate is too high, and not close yet."],
      [9000, "Your estimate is too high, and far off (more than 10x)."],
      [50, "Your estimate is too low, and far off (more than 10x)."],
      [0, "Your estimate is too low, and far off."],
      [-5, "Your estimate is too low, and far off."],
    ];
    for (const [value, message] of cases) {
      expect(grade(spec, value).feedback[0].message).toBe(message);
    }
  });

  it("exact and tight specs can still call a near miss close", () => {
    const cases: [number, number, number, string][] = [
      // target, tolerancePct, submission, expected size
      [18, 0, 17, "too low, but close"],
      [1204, 0, 1203, "too low, but close"],
      [111, 0, 110, "too low, but close"],
      [5, 0, 7, "too high, but close"],
      [5, 0, 8, "too high, and not close yet"],
      [1999000, 1, 1950000, "too low, but close"],
      [0.96, 2, 0.9, "too low, but close"],
      [0.96, 2, 0, "too low, and far off"],
    ];
    for (const [target, tolerancePct, value, size] of cases) {
      const spec: NumericSpec = { kind: "numeric", target, tolerancePct, unit: "tokens" };
      expect(grade(spec, value).feedback[0].message).toBe(`Your estimate is ${size}.`);
    }
  });

  it("accepts the { value, unit } submission shape", () => {
    expect(grade(cost, { value: 210, unit: "USD" }).pass).toBe(true);
    expect(grade(cost, { value: 210 }).pass).toBe(true);
  });

  it("fails on a unit mismatch even when the value is in band", () => {
    const r = grade(cost, { value: 200, unit: "EUR" });
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("numeric.unit-mismatch");
  });

  it("zero target only passes on an exact zero", () => {
    const zero: NumericSpec = { kind: "numeric", target: 0, tolerancePct: 10, unit: "tokens" };
    expect(grade(zero, 0).pass).toBe(true);
    expect(grade(zero, 1).pass).toBe(false);
  });

  it("negative targets use |target| for the band", () => {
    const neg: NumericSpec = { kind: "numeric", target: -50, tolerancePct: 10, unit: "USD" };
    expect(grade(neg, -54).pass).toBe(true);
    expect(grade(neg, -56).pass).toBe(false);
  });

  it("wrong-type and non-finite submissions fail without throwing", () => {
    expect(grade(cost, "200").pass).toBe(false);
    expect(grade(cost, Number.NaN).pass).toBe(false);
    expect(grade(cost, Number.POSITIVE_INFINITY).pass).toBe(false);
    expect(grade(cost, null).feedback[0].key).toBe("numeric.invalid-submission");
  });

  it("invalid spec (negative tolerance) fails safe", () => {
    const bad: NumericSpec = { kind: "numeric", target: 10, tolerancePct: -5, unit: "USD" };
    const r = grade(bad, 10);
    expect(r.pass).toBe(false);
    expect(r.feedback[0].key).toBe("numeric.invalid-spec");
  });
});
