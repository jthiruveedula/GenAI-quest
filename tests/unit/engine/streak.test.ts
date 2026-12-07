import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1, StreakState } from "../../../src/storage/progress";
import {
  addDays,
  applyActivityToStreak,
  applyActivityToStreakState,
  dayDiff,
  earnFreeze,
} from "../../../src/engine/streak";

function streak(partial: Partial<StreakState>): StreakState {
  return {
    lastActivityDate: "",
    current: 0,
    longest: 0,
    freezesBanked: 0,
    freezesUsed: [],
    ...partial,
  };
}

describe("streak: date helpers", () => {
  it("dayDiff handles month/year boundaries and leap years", () => {
    expect(dayDiff("2026-12-31", "2027-01-01")).toBe(1);
    expect(dayDiff("2024-02-28", "2024-03-01")).toBe(2); // 2024 is a leap year
    expect(dayDiff("2026-02-28", "2026-03-01")).toBe(1);
    expect(dayDiff("2026-12-06", "2026-12-06")).toBe(0);
    expect(dayDiff("bogus", "2026-12-06")).toBeNull();
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("streak: activity rules (§7.3)", () => {
  it("first activity starts a streak of 1", () => {
    const s = applyActivityToStreakState(streak({}), "2026-12-06", "lab-attempt");
    expect(s.current).toBe(1);
    expect(s.longest).toBe(1);
    expect(s.lastActivityDate).toBe("2026-12-06");
  });

  it("same-day activity does not double count; non-streak kinds never count", () => {
    const s1 = applyActivityToStreakState(streak({}), "2026-12-06", "lab-attempt");
    expect(applyActivityToStreakState(s1, "2026-12-06", "challenge-attempt")).toBe(s1);
    expect(applyActivityToStreakState(s1, "2026-12-07", "other")).toBe(s1);
  });

  it("consecutive days increment and track longest", () => {
    let s = streak({ lastActivityDate: "2026-12-05", current: 4, longest: 4 });
    s = applyActivityToStreakState(s, "2026-12-06", "challenge-attempt");
    expect(s.current).toBe(5);
    expect(s.longest).toBe(5);
  });

  it("boundary: exactly one missed day with a banked freeze survives and consumes it", () => {
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2026-12-04", current: 5, longest: 5, freezesBanked: 1 }),
      "2026-12-06",
      "lab-attempt",
    );
    expect(s.current).toBe(6);
    expect(s.freezesBanked).toBe(0);
    expect(s.freezesUsed).toEqual(["2026-12-05"]); // the missed date is recorded
    expect(s.lastActivityDate).toBe("2026-12-06");
  });

  it("boundary: exactly one missed day with NO freeze resets to 1 on next activity", () => {
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2026-12-04", current: 5, longest: 5, freezesBanked: 0 }),
      "2026-12-06",
      "lab-attempt",
    );
    expect(s.current).toBe(1);
    expect(s.longest).toBe(5); // longest is never lost
  });

  it("boundary: gap 3 with a full bank of 2 survives — both missed days covered (R2 Finding 4)", () => {
    // Miss Friday and Saturday, return Sunday: the absence pattern the
    // freeze bank exists for. Each missed day consumes one freeze and
    // is stamped in freezesUsed.
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2026-12-03", current: 5, longest: 5, freezesBanked: 2 }),
      "2026-12-06",
      "lab-attempt",
    );
    expect(s.current).toBe(6);
    expect(s.longest).toBe(6);
    expect(s.freezesBanked).toBe(0);
    expect(s.freezesUsed).toEqual(["2026-12-04", "2026-12-05"]);
    expect(s.lastActivityDate).toBe("2026-12-06");
  });

  it("boundary: gap 3 with only 1 freeze banked resets — and spends nothing (R2 Finding 4)", () => {
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2026-12-03", current: 5, longest: 5, freezesBanked: 1 }),
      "2026-12-06",
      "lab-attempt",
    );
    expect(s.current).toBe(1);
    expect(s.longest).toBe(5);
    expect(s.freezesBanked).toBe(1); // a freeze is spent only on a day it actually covers
    expect(s.freezesUsed).toEqual([]);
  });

  it("boundary: gap 4 exceeds even a full bank of 2 and resets (R2 Finding 4)", () => {
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2026-12-02", current: 5, longest: 5, freezesBanked: 2 }),
      "2026-12-06",
      "lab-attempt",
    );
    expect(s.current).toBe(1);
    expect(s.freezesBanked).toBe(2);
    expect(s.freezesUsed).toEqual([]);
  });

  it("a review outcome counts as streak activity (R2 Finding 9)", () => {
    const s1 = applyActivityToStreakState(streak({}), "2026-12-06", "review");
    expect(s1.current).toBe(1);
    expect(s1.lastActivityDate).toBe("2026-12-06");
    // A review-only next day keeps the streak alive like any work day.
    const s2 = applyActivityToStreakState(s1, "2026-12-07", "review");
    expect(s2.current).toBe(2);
  });

  it("boundary: freeze coverage across a month edge (missed Jan 31, back Feb 1)", () => {
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2027-01-30", current: 3, longest: 3, freezesBanked: 1 }),
      "2027-02-01",
      "challenge-attempt",
    );
    expect(s.current).toBe(4);
    expect(s.freezesUsed).toEqual(["2027-01-31"]);
  });

  it("boundary: leap day — activity Feb 28 then Mar 1 in a leap year is one missed day", () => {
    const s = applyActivityToStreakState(
      streak({ lastActivityDate: "2024-02-28", current: 2, longest: 2, freezesBanked: 1 }),
      "2024-03-01",
      "lab-attempt",
    );
    expect(s.current).toBe(3);
    expect(s.freezesUsed).toEqual(["2024-02-29"]);
  });

  it("backwards clock never punishes", () => {
    const before = streak({ lastActivityDate: "2026-12-06", current: 3, longest: 3 });
    expect(applyActivityToStreakState(before, "2026-12-05", "lab-attempt")).toBe(before);
  });

  it("earnFreeze caps at 2", () => {
    expect(earnFreeze(streak({ freezesBanked: 0 })).freezesBanked).toBe(1);
    expect(earnFreeze(streak({ freezesBanked: 2 })).freezesBanked).toBe(2);
  });

  it("progress wrapper returns the same reference when nothing changes", () => {
    const p: ProgressV1 = createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));
    expect(applyActivityToStreak(p, "2026-12-06", "other")).toBe(p);
    const next = applyActivityToStreak(p, "2026-12-06", "lab-attempt");
    expect(next).not.toBe(p);
    expect(next.streak.current).toBe(1);
    expect(p.streak.current).toBe(0); // input untouched
  });
});
