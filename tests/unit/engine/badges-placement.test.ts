import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import { completeLab, passBoss, passChallenge, recordChallengeAttempt } from "../../../src/engine/xp";
import { buildBadgeDefs, evaluateBadges } from "../../../src/engine/badges";
import {
  applyPlacementResult,
  placementChallengeWorld,
  recommendWorld,
} from "../../../src/engine/placement";
import type { QuestStructure } from "../../../src/engine/unlock";

const NOW = "2026-12-06T12:00:00.000Z";
const fresh = (): ProgressV1 => createFreshProgress(new Date(NOW));

const STRUCTURE: QuestStructure = [
  { worldId: "world-01", levelIds: ["w1-l1", "w1-l2"], bossLevelId: "w1-boss" },
  { worldId: "world-02", levelIds: ["w2-l1"], bossLevelId: "w2-boss" },
];

describe("badges (§7.5)", () => {
  it("boss badge is earned by the boss pass itself", () => {
    const p = passBoss(fresh(), "world-01", { nowIso: NOW }).progress;
    const { newlyEarned, progress } = evaluateBadges(p, { worlds: STRUCTURE }, NOW);
    expect(newlyEarned).toContain("boss-world-01");
    expect(progress.badges["boss-world-01"]).toBe(NOW);
  });

  it("world completion needs every level challenge AND the boss", () => {
    let p = fresh();
    p = passChallenge(completeLab(p, "w1-l1", 1).progress, "w1-l1", 50, 1, 1, NOW).progress;
    p = passChallenge(completeLab(p, "w1-l2", 1).progress, "w1-l2", 50, 1, 1, NOW).progress;
    let result = evaluateBadges(p, { worlds: STRUCTURE }, NOW);
    expect(result.newlyEarned).not.toContain("world-complete-world-01"); // boss missing

    p = passBoss(p, "world-01", { nowIso: NOW }).progress;
    result = evaluateBadges(p, { worlds: STRUCTURE }, NOW);
    expect(result.newlyEarned).toContain("world-complete-world-01");
  });

  it("earning is idempotent: second evaluation earns nothing and keeps earnedAt", () => {
    const p = passBoss(fresh(), "world-01", { nowIso: NOW }).progress;
    const first = evaluateBadges(p, { worlds: STRUCTURE }, NOW);
    const second = evaluateBadges(first.progress, { worlds: STRUCTURE }, "2027-01-01T00:00:00.000Z");
    expect(second.newlyEarned).toEqual([]);
    expect(second.progress).toBe(first.progress);
    expect(second.progress.badges["boss-world-01"]).toBe(NOW);
  });

  it("First Real Embedding fires from the save's modelCache", () => {
    const base = fresh();
    expect(evaluateBadges(base, {}, NOW).newlyEarned).toEqual([]);
    const cached: ProgressV1 = {
      ...base,
      modelCache: { embedding: "cached", sizeBytes: 23_000_000, cachedAt: NOW },
    };
    expect(evaluateBadges(cached, {}, NOW).newlyEarned).toContain("first-real-embedding");
  });

  it("Injection Wall via flag or an injection level pass; Budget Hawk via first-attempt cost pass", () => {
    expect(evaluateBadges(fresh(), { flags: { injectionDefendPassed: true } }, NOW).newlyEarned)
      .toContain("injection-wall");

    let p = recordChallengeAttempt(fresh(), "w5-cost-lab");
    p = passChallenge(p, "w5-cost-lab", 50, 1, 1, NOW).progress;
    expect(evaluateBadges(p, {}, NOW).newlyEarned).toContain("budget-hawk");

    let p2 = recordChallengeAttempt(fresh(), "w5-cost-lab");
    p2 = recordChallengeAttempt(p2, "w5-cost-lab"); // second attempt → no Budget Hawk
    p2 = passChallenge(p2, "w5-cost-lab", 50, 1, 1, NOW).progress;
    expect(evaluateBadges(p2, {}, NOW).newlyEarned).not.toContain("budget-hawk");
  });

  it("buildBadgeDefs covers per-world + cross-cutting badges", () => {
    const ids = buildBadgeDefs(STRUCTURE).map((d) => d.id);
    expect(ids).toContain("boss-world-01");
    expect(ids).toContain("world-complete-world-02");
    expect(ids).toContain("first-real-embedding");
    expect(ids).toContain("injection-wall");
    expect(ids).toContain("budget-hawk");
  });
});

describe("placement (§7.6)", () => {
  const bands = [
    { minScore01: 0.85, worldId: "world-03" },
    { minScore01: 0.6, worldId: "world-02" },
    { minScore01: 0.3, worldId: "world-02" },
  ];
  const structure3: QuestStructure = [
    ...STRUCTURE,
    { worldId: "world-03", levelIds: ["w3-l1"], bossLevelId: "w3-boss" },
  ];

  it("score bands map to the highest world whose threshold is met (inclusive)", () => {
    expect(recommendWorld(0.9, bands, structure3)).toBe("world-03");
    expect(recommendWorld(0.85, bands, structure3)).toBe("world-03");
    expect(recommendWorld(0.6, bands, structure3)).toBe("world-02");
    expect(recommendWorld(0.1, bands, structure3)).toBe("world-01"); // below all bands → start
    expect(recommendWorld(0.5, [], structure3)).toBe("world-01");
    expect(recommendWorld(0.5, bands, [])).toBeNull();
  });

  it("applyPlacementResult records the result, awards nothing, preserves prior skips", () => {
    const before: ProgressV1 = {
      ...fresh(),
      placement: { takenAt: "2026-01-01T00:00:00.000Z", recommendedWorld: "world-01", skippedViaBoss: ["world-01"] },
    };
    const after = applyPlacementResult(before, "world-02", NOW);
    expect(after.placement?.recommendedWorld).toBe("world-02");
    expect(after.placement?.takenAt).toBe(NOW);
    expect(after.placement?.skippedViaBoss).toEqual(["world-01"]);
    expect(after.xp).toBe(0);
    expect(after.badges).toEqual({});
    expect(after.levels).toEqual({}); // never auto-completes
  });

  it("placementChallengeWorld is the world before the recommendation", () => {
    expect(placementChallengeWorld("world-02", structure3)).toBe("world-01");
    expect(placementChallengeWorld("world-03", structure3)).toBe("world-02");
    expect(placementChallengeWorld("world-01", structure3)).toBeNull();
  });
});
