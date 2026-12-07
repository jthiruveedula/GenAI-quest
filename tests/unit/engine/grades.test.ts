import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import {
  DEFAULT_GRADE_THRESHOLDS,
  gradeForLevel,
  gradeImproves,
  masteryGrade,
} from "../../../src/engine/grades";
import type { GradeThresholds } from "../../../src/engine/grades";
import { completeLab, passChallenge, recordChallengeAttempt } from "../../../src/engine/xp";
import { gradeSetMatch } from "../../../src/graders/index";

const NOW = "2026-12-06T12:00:00.000Z";
const fresh = (): ProgressV1 => createFreshProgress(new Date(NOW));

describe("mastery grades: pure derivation from score01 (M1-17)", () => {
  it("default ladder boundaries are inclusive at every cutoff", () => {
    expect(masteryGrade(1)).toBe("S");
    expect(masteryGrade(0.95)).toBe("S"); // exactly at the S cutoff
    expect(masteryGrade(0.9499)).toBe("A");
    expect(masteryGrade(0.85)).toBe("A"); // exactly at the A cutoff
    expect(masteryGrade(0.8499)).toBe("B");
    expect(masteryGrade(0.7)).toBe("B"); // exactly at the B cutoff
    expect(masteryGrade(0.6999)).toBe("C");
    expect(masteryGrade(0)).toBe("C");
  });

  it("out-of-range scores clamp instead of throwing", () => {
    expect(masteryGrade(1.5)).toBe("S");
    expect(masteryGrade(-0.2)).toBe("C");
    expect(masteryGrade(Number.NaN)).toBe("C");
  });

  it("content-supplied thresholds replace the default ladder", () => {
    const strict: GradeThresholds = { s: 0.99, a: 0.9, b: 0.8 };
    expect(masteryGrade(0.95, strict)).toBe("A");
    expect(masteryGrade(0.99, strict)).toBe("S");
    expect(masteryGrade(0.75, strict)).toBe("C");
    expect(masteryGrade(0.95)).toBe("S"); // default ladder unaffected
    expect(DEFAULT_GRADE_THRESHOLDS).toEqual({ s: 0.95, a: 0.85, b: 0.7 });
  });

  it("identical artefact ⇒ identical grade (deterministic across calls)", () => {
    for (const score of [0, 0.42, 0.7, 0.85, 0.95, 1]) {
      expect(masteryGrade(score)).toBe(masteryGrade(score));
    }
  });

  it("gradeImproves compares standing, null-safe", () => {
    expect(gradeImproves(null, "C")).toBe(true);
    expect(gradeImproves("B", "A")).toBe(true);
    expect(gradeImproves("A", "A")).toBe(false);
    expect(gradeImproves("S", "B")).toBe(false);
    expect(gradeImproves("A", null)).toBe(false);
  });
});

describe("mastery grades: on a save (M1-17)", () => {
  it("no grade until the challenge is passed, then it derives from bestScore01", () => {
    let p = completeLab(fresh(), "w1-l1", 1).progress;
    expect(gradeForLevel(p, "w1-l1")).toBeNull();
    p = passChallenge(p, "w1-l1", 50, 0.8, 1, NOW).progress;
    expect(gradeForLevel(p, "w1-l1")).toBe("B");
  });

  it("a replay raises the grade while paying 0 XP (anti-farming untouched)", () => {
    let p = completeLab(fresh(), "w1-l1", 1).progress;
    const first = passChallenge(p, "w1-l1", 50, 0.72, 1, NOW);
    p = first.progress;
    expect(first.xpAwarded).toBe(50);
    expect(gradeForLevel(p, "w1-l1")).toBe("B");
    const xpBefore = p.xp;
    const replay = passChallenge(p, "w1-l1", 50, 0.97, 1, NOW);
    expect(replay.xpAwarded).toBe(0);
    expect(replay.progress.xp).toBe(xpBefore);
    expect(gradeForLevel(replay.progress, "w1-l1")).toBe("S");
    // A worse replay never lowers the recorded grade.
    const worse = passChallenge(replay.progress, "w1-l1", 50, 0.1, 1, NOW);
    expect(gradeForLevel(worse.progress, "w1-l1")).toBe("S");
  });

  it("per-challenge thresholds flow through gradeForLevel", () => {
    let p = completeLab(fresh(), "w1-l1", 1).progress;
    p = passChallenge(p, "w1-l1", 50, 0.9, 1, NOW).progress;
    expect(gradeForLevel(p, "w1-l1")).toBe("A");
    expect(gradeForLevel(p, "w1-l1", { s: 0.9, a: 0.8, b: 0.6 })).toBe("S");
  });

  it("S requires a clean extras history when S and A share a cutoff (R2 Finding 1)", () => {
    // Boss pattern: A and S both sit at score 1.0; extras separate them.
    const bossThresholds: GradeThresholds = { s: 1.0, a: 1.0, b: 0.8 };
    const clean = passChallenge(fresh(), "w1-boss", 180, 1, 1, NOW).progress;
    expect(gradeForLevel(clean, "w1-boss", bossThresholds)).toBe("S");

    // Same perfect score, but an earlier attempt banked a false
    // selection: the score-derived S reads as A.
    const dirtyResult = gradeSetMatch(
      { kind: "set-match", allowExtras: false, expected: ["fault-a"] },
      ["fault-a", "fault-x"],
    );
    let p = recordChallengeAttempt(fresh(), "w1-boss", dirtyResult);
    p = passChallenge(p, "w1-boss", 180, 1, 1, NOW).progress;
    expect(p.levels["w1-boss"].bestScore01).toBe(1);
    expect(gradeForLevel(p, "w1-boss", bossThresholds)).toBe("A");
    // Grades below S are untouched by the extras rule.
    expect(gradeForLevel(p, "w1-boss", { s: 1.0, a: 0.9, b: 0.8 })).toBe("A");
  });
});
