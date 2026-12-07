import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import { completeLab, passBoss, passChallenge } from "../../../src/engine/xp";
import {
  deriveLevelStatus,
  isBossAttemptable,
  isLevelUnlocked,
  isWorldUnlocked,
  markWorldSkipped,
} from "../../../src/engine/unlock";
import type { QuestStructure } from "../../../src/engine/unlock";

const NOW = "2026-12-06T12:00:00.000Z";
const fresh = (): ProgressV1 => createFreshProgress(new Date(NOW));

const STRUCTURE: QuestStructure = [
  { worldId: "world-01", levelIds: ["w1-l1", "w1-l2"], bossLevelId: "w1-boss" },
  { worldId: "world-02", levelIds: ["w2-l1", "w2-l2"], bossLevelId: "w2-boss" },
  { worldId: "world-03", levelIds: ["w3-l1"], bossLevelId: "w3-boss" },
];

describe("unlock: worlds (§7.2 — boss pass, never XP)", () => {
  it("world 1 is always unlocked; later worlds start locked", () => {
    const p = fresh();
    expect(isWorldUnlocked(p, STRUCTURE, "world-01")).toBe(true);
    expect(isWorldUnlocked(p, STRUCTURE, "world-02")).toBe(false);
    expect(isWorldUnlocked(p, STRUCTURE, "world-99")).toBe(false);
  });

  it("a huge XP balance alone unlocks nothing", () => {
    const rich = { ...fresh(), xp: 99999, lifetimeXp: 99999 };
    expect(isWorldUnlocked(rich, STRUCTURE, "world-02")).toBe(false);
  });

  it("passing world 1's boss unlocks world 2 only", () => {
    const p = passBoss(fresh(), "world-01", { nowIso: NOW }).progress;
    expect(isWorldUnlocked(p, STRUCTURE, "world-02")).toBe(true);
    expect(isWorldUnlocked(p, STRUCTURE, "world-03")).toBe(false);
  });
});

describe("unlock: levels", () => {
  it("level 1 available in an unlocked world; level 2 needs level 1's challenge", () => {
    const p = fresh();
    expect(isLevelUnlocked(p, STRUCTURE, "world-01", "w1-l1")).toBe(true);
    expect(isLevelUnlocked(p, STRUCTURE, "world-01", "w1-l2")).toBe(false);
    const afterLab = completeLab(p, "w1-l1", 1).progress;
    expect(isLevelUnlocked(afterLab, STRUCTURE, "world-01", "w1-l2")).toBe(false); // lab alone is not enough
    const afterPass = passChallenge(afterLab, "w1-l1", 50, 1, 1, NOW).progress;
    expect(isLevelUnlocked(afterPass, STRUCTURE, "world-01", "w1-l2")).toBe(true);
  });

  it("levels in a locked world stay locked", () => {
    expect(isLevelUnlocked(fresh(), STRUCTURE, "world-02", "w2-l1")).toBe(false);
  });

  it("deriveLevelStatus reflects stored progress", () => {
    let p = fresh();
    expect(deriveLevelStatus(p, STRUCTURE, "world-01", "w1-l1")).toBe("available");
    expect(deriveLevelStatus(p, STRUCTURE, "world-01", "w1-l2")).toBe("locked");
    p = completeLab(p, "w1-l1", 1).progress;
    expect(deriveLevelStatus(p, STRUCTURE, "world-01", "w1-l1")).toBe("in-progress");
    p = passChallenge(p, "w1-l1", 50, 1, 1, NOW).progress;
    expect(deriveLevelStatus(p, STRUCTURE, "world-01", "w1-l1")).toBe("completed");
  });
});

describe("unlock: boss attempt gate", () => {
  it("boss is not attemptable until every lab in its world is complete", () => {
    let p = fresh();
    expect(isBossAttemptable(p, STRUCTURE, "world-01")).toBe(false);
    p = completeLab(p, "w1-l1", 1).progress;
    expect(isBossAttemptable(p, STRUCTURE, "world-01")).toBe(false);
    p = completeLab(p, "w1-l2", 1).progress;
    // Challenges unpassed is fine — labs are the gate (§7.2).
    expect(isBossAttemptable(p, STRUCTURE, "world-01")).toBe(true);
  });

  it("boss of a locked world is not attemptable without the placement flag", () => {
    expect(isBossAttemptable(fresh(), STRUCTURE, "world-02")).toBe(false);
    expect(
      isBossAttemptable(fresh(), STRUCTURE, "world-02", { viaPlacementChallenge: true }),
    ).toBe(true);
  });

  it("a passed boss is always re-attemptable", () => {
    const p = passBoss(fresh(), "world-01", { nowIso: NOW }).progress;
    expect(isBossAttemptable(p, STRUCTURE, "world-01")).toBe(true);
  });
});

describe("unlock: boss-skip via placement (§7.2/§7.6)", () => {
  it("cold boss pass + markWorldSkipped: levels available (not completed, 0 XP), next world unlocked", () => {
    let p = passBoss(fresh(), "world-01", { bossLevelId: "w1-boss", nowIso: NOW }).progress;
    p = markWorldSkipped(p, "world-01", NOW, STRUCTURE);

    expect(p.placement?.skippedViaBoss).toEqual(["world-01"]);
    expect(isWorldUnlocked(p, STRUCTURE, "world-02")).toBe(true);
    expect(isLevelUnlocked(p, STRUCTURE, "world-01", "w1-l1")).toBe(true);
    expect(isLevelUnlocked(p, STRUCTURE, "world-01", "w1-l2")).toBe(true);
    // Available, NOT auto-completed:
    expect(p.levels["w1-l1"]).toBeUndefined();
    expect(p.levels["w1-l2"]).toBeUndefined();
    // Skipped levels can still be played and passed for real afterwards:
    const played = passChallenge(
      completeLab(p, "w1-l2", 1).progress,
      "w1-l2",
      50,
      1,
      1,
      NOW,
    );
    expect(played.xpAwarded).toBe(50);
  });

  it("markWorldSkipped refuses a world whose levels were honestly passed", () => {
    let p = completeLab(fresh(), "w1-l1", 1).progress;
    p = passChallenge(p, "w1-l1", 50, 1, 1, NOW).progress;
    p = passBoss(p, "world-01", { nowIso: NOW }).progress;
    const after = markWorldSkipped(p, "world-01", NOW, STRUCTURE);
    expect(after.placement?.skippedViaBoss ?? []).toEqual([]);
  });

  it("markWorldSkipped is idempotent", () => {
    let p = passBoss(fresh(), "world-01", { nowIso: NOW }).progress;
    p = markWorldSkipped(p, "world-01", NOW, STRUCTURE);
    expect(markWorldSkipped(p, "world-01", NOW, STRUCTURE)).toBe(p);
  });
});
