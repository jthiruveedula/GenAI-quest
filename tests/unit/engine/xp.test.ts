import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import {
  BOSS_XP,
  LAB_XP,
  completeLab,
  levelXpReward,
  passBoss,
  passChallenge,
  recordChallengeAttempt,
} from "../../../src/engine/xp";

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
