import { describe, expect, it } from "vitest";
import { MAX_XP, createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import {
  BOSS_XP,
  LAB_XP,
  completeLab,
  gradeHasExtras,
  levelXpReward,
  passBoss,
  passChallenge,
  recordChallengeAttempt,
} from "../../../src/engine/xp";
import { gradeForLevel } from "../../../src/engine/grades";
import type { GradeThresholds } from "../../../src/engine/grades";
import { gradeNumeric, gradeSetMatch } from "../../../src/graders/index";
import type { SetMatchSpec } from "../../../src/graders/index";

const NOW = "2026-12-06T12:00:00.000Z";
const fresh = (): ProgressV1 => createFreshProgress(new Date(NOW));

describe("xp: labs", () => {
  it("awards 20 XP on first lab completion, to both xp and lifetimeXp", () => {
    const { progress, xpAwarded } = completeLab(fresh(), "w1-l1", 1);
    expect(xpAwarded).toBe(LAB_XP);
    expect(progress.xp).toBe(20);
    expect(progress.lifetimeXp).toBe(20);
    expect(progress.levels["w1-l1"].labCompleted).toBe(true);
    expect(progress.levels["w1-l1"].status).toBe("in-progress");
  });

  it("awards 0 on lab replay (anti-farming), even at a newer contentVersion", () => {
    const first = completeLab(fresh(), "w1-l1", 1).progress;
    const replay = completeLab(first, "w1-l1", 2);
    expect(replay.xpAwarded).toBe(0);
    expect(replay.progress.xp).toBe(20);
  });

  it("does not mutate the input progress", () => {
    const p = fresh();
    completeLab(p, "w1-l1", 1);
    expect(p.xp).toBe(0);
    expect(p.levels).toEqual({});
  });

  it("levelXpReward = lab 20 + passXp", () => {
    expect(levelXpReward(40)).toBe(60);
    expect(levelXpReward(60)).toBe(80);
  });
});

describe("xp: challenges", () => {
  it("awards passXp once; replays give 0 but update bestScore01", () => {
    const first = passChallenge(fresh(), "w1-l1", 50, 0.7, 1, NOW);
    expect(first.xpAwarded).toBe(50);
    expect(first.progress.levels["w1-l1"].status).toBe("completed");
    expect(first.progress.levels["w1-l1"].completedAt).toBe(NOW);

    const replay = passChallenge(first.progress, "w1-l1", 50, 0.9, 1, NOW);
    expect(replay.xpAwarded).toBe(0);
    expect(replay.progress.xp).toBe(50);
    expect(replay.progress.levels["w1-l1"].bestScore01).toBe(0.9);
  });

  it("clamps score01 into 0..1", () => {
    const r = passChallenge(fresh(), "w1-l1", 40, 1.4, 1, NOW);
    expect(r.progress.levels["w1-l1"].bestScore01).toBe(1);
  });

  it("recordChallengeAttempt increments attempts and marks in-progress", () => {
    const p = recordChallengeAttempt(recordChallengeAttempt(fresh(), "w1-l1"), "w1-l1");
    expect(p.levels["w1-l1"].attempts).toBe(2);
    expect(p.levels["w1-l1"].status).toBe("in-progress");
  });

  it("keeps the original completedAt + contentVersion on replay", () => {
    const first = passChallenge(fresh(), "w1-l1", 50, 0.5, 1, NOW).progress;
    const replay = passChallenge(first, "w1-l1", 50, 0.6, 3, "2027-01-01T00:00:00.000Z");
    expect(replay.progress.levels["w1-l1"].completedAt).toBe(NOW);
    expect(replay.progress.levels["w1-l1"].contentVersion).toBe(1);
  });
});

describe("xp: bosses", () => {
  it("awards 200 XP once per world and banks a freeze", () => {
    const first = passBoss(fresh(), "world-01", { nowIso: NOW });
    expect(first.xpAwarded).toBe(BOSS_XP);
    expect(first.freezeBanked).toBe(true);
    expect(first.progress.bossesPassed).toEqual(["world-01"]);
    expect(first.progress.streak.freezesBanked).toBe(1);

    const replay = passBoss(first.progress, "world-01", { nowIso: NOW });
    expect(replay.xpAwarded).toBe(0);
    expect(replay.progress.xp).toBe(200);
    expect(replay.progress.streak.freezesBanked).toBe(1);
  });

  it("freeze banking caps at 2 across three boss passes", () => {
    let p = fresh();
    p = passBoss(p, "world-01", { nowIso: NOW }).progress;
    p = passBoss(p, "world-02", { nowIso: NOW }).progress;
    const third = passBoss(p, "world-03", { nowIso: NOW });
    expect(third.progress.streak.freezesBanked).toBe(2);
    expect(third.freezeBanked).toBe(false);
    expect(third.xpAwarded).toBe(200); // XP still awarded; only the freeze caps
  });

  it("marks the boss level state completed when bossLevelId is given", () => {
    const r = passBoss(fresh(), "world-01", { bossLevelId: "w1-boss", contentVersion: 1, nowIso: NOW });
    expect(r.progress.levels["w1-boss"].status).toBe("completed");
    expect(r.progress.levels["w1-boss"].challengePassed).toBe(true);
  });
});

describe("xp: bosses — honest scoring + extras banking (R2 Finding 1)", () => {
  // The W1 boss's content thresholds (boss.json): C 0.6 / B 0.8 /
  // A 1.0 / S 1.0, in the engine's { s, a, b } shape.
  const BOSS_THRESHOLDS: GradeThresholds = { s: 1.0, a: 1.0, b: 0.8 };
  const FAULTS: SetMatchSpec = {
    kind: "set-match",
    allowExtras: false,
    minRecall: 0.8,
    expected: ["fault-a", "fault-b", "fault-c", "fault-d", "fault-e"],
  };

  it("records the passing attempt's REAL score01 — a 4-of-5 pass is 0.8, not a stamped 1", () => {
    const result = gradeSetMatch(FAULTS, ["fault-a", "fault-b", "fault-c", "fault-d"]);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(0.8);
    const r = passBoss(fresh(), "world-01", {
      bossLevelId: "w1-boss",
      score01: result.score01,
      extrasBanked: gradeHasExtras(result),
      nowIso: NOW,
    });
    expect(r.progress.levels["w1-boss"].bestScore01).toBe(0.8);
    // …and the grade ladder can finally see it: 0.8 is a B, not an A.
    expect(gradeForLevel(r.progress, "w1-boss", BOSS_THRESHOLDS)).toBe("B");
  });

  it("never invents a score: an ungraded pass keeps the previous best (no force-stamp of 1)", () => {
    const r = passBoss(fresh(), "world-01", { bossLevelId: "w1-boss", nowIso: NOW });
    expect(r.progress.levels["w1-boss"].challengePassed).toBe(true);
    expect(r.progress.levels["w1-boss"].bestScore01).toBe(0);
  });

  it("a replay pass raises bestScore01 (still 0 XP) and clamps the score", () => {
    const first = passBoss(fresh(), "world-01", {
      bossLevelId: "w1-boss",
      score01: 0.8,
      nowIso: NOW,
    });
    const replay = passBoss(first.progress, "world-01", {
      bossLevelId: "w1-boss",
      score01: 1.4,
      nowIso: NOW,
    });
    expect(replay.xpAwarded).toBe(0);
    expect(replay.progress.levels["w1-boss"].bestScore01).toBe(1);
    expect(gradeForLevel(replay.progress, "w1-boss", BOSS_THRESHOLDS)).toBe("S");
  });

  it("gradeHasExtras reads the set-match extras check; other graders can never bank extras", () => {
    const withExtras = gradeSetMatch(FAULTS, ["fault-a", "fault-b", "fault-c", "fault-d", "fault-x"]);
    expect(withExtras.pass).toBe(false); // extras fail the attempt…
    expect(gradeHasExtras(withExtras)).toBe(true); // …and bank
    const clean = gradeSetMatch(FAULTS, ["fault-a", "fault-b", "fault-c", "fault-d", "fault-e"]);
    expect(gradeHasExtras(clean)).toBe(false);
    const numeric = gradeNumeric({ kind: "numeric", target: 5, tolerancePct: 0, unit: "tokens" }, 5);
    expect(gradeHasExtras(numeric)).toBe(false);
  });

  it("extras banked on a FAILED attempt stick: a later perfect pass grades A, not S", () => {
    // Attempt 1: finds 4 real faults but also selects a false one.
    const dirty = gradeSetMatch(FAULTS, ["fault-a", "fault-b", "fault-c", "fault-d", "fault-x"]);
    let p = recordChallengeAttempt(fresh(), "w1-boss", dirty);
    expect(p.levels["w1-boss"].extrasBanked).toBe(true);
    expect(p.levels["w1-boss"].attempts).toBe(1);
    // Attempt 2: a flawless pass — real score 1.0, no extras this time.
    const clean = gradeSetMatch(FAULTS, [...FAULTS.expected]);
    p = passBoss(p, "world-01", {
      bossLevelId: "w1-boss",
      score01: clean.score01,
      extrasBanked: gradeHasExtras(clean),
      nowIso: NOW,
    }).progress;
    expect(p.levels["w1-boss"].bestScore01).toBe(1);
    expect(p.levels["w1-boss"].extrasBanked).toBe(true); // across attempts — never cleared
    expect(gradeForLevel(p, "w1-boss", BOSS_THRESHOLDS)).toBe("A");
  });

  it("extras on the passing attempt itself also foreclose S", () => {
    const spec: SetMatchSpec = { ...FAULTS, allowExtras: true };
    const result = gradeSetMatch(spec, [...FAULTS.expected, "fault-x"]);
    expect(result.pass).toBe(true);
    expect(gradeHasExtras(result)).toBe(true);
    const p = passBoss(fresh(), "world-01", {
      bossLevelId: "w1-boss",
      score01: result.score01,
      extrasBanked: gradeHasExtras(result),
      nowIso: NOW,
    }).progress;
    expect(gradeForLevel(p, "w1-boss", BOSS_THRESHOLDS)).toBe("A");
  });

  it("recordChallengeAttempt without a grade result banks nothing", () => {
    const p = recordChallengeAttempt(fresh(), "w1-boss");
    expect(p.levels["w1-boss"].extrasBanked).toBe(false);
    expect(p.levels["w1-boss"].attempts).toBe(1);
  });
});

describe("xp: award ceiling (security L-03)", () => {
  it("awards clamp at MAX_XP and can never push a total to Infinity", () => {
    const nearCap: ProgressV1 = { ...fresh(), xp: MAX_XP - 2, lifetimeXp: MAX_XP - 2 };
    const { progress, xpAwarded } = completeLab(nearCap, "w1-l1", 1);
    expect(xpAwarded).toBe(LAB_XP);
    expect(progress.xp).toBe(MAX_XP);
    expect(progress.lifetimeXp).toBe(MAX_XP);
    expect(Number.isFinite(progress.xp)).toBe(true);
    expect(Number.isFinite(progress.lifetimeXp)).toBe(true);
    // Serialising the clamped save can never produce a null XP field.
    const roundTripped = JSON.parse(JSON.stringify(progress)) as ProgressV1;
    expect(roundTripped.lifetimeXp).toBe(MAX_XP);
  });
});
