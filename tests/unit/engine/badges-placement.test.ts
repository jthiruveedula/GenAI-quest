import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import { completeLab, passBoss, passChallenge, recordChallengeAttempt } from "../../../src/engine/xp";
import { buildBadgeDefs, evaluateBadges } from "../../../src/engine/badges";
import {
  applyPlacementResult,
  evaluateBoundaries,
  placementChallengeWorld,
  recommendWorld,
  recommendWorldFromBoundaries,
} from "../../../src/engine/placement";
import type {
  PlacementBoundaryBand,
  PlacementBoundaryResult,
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

describe("placement: performance-first boundaries (M1-15)", () => {
  const structure5: QuestStructure = [
    { worldId: "world-01", levelIds: ["w1-l1"], bossLevelId: "w1-boss" },
    { worldId: "world-02", levelIds: ["w2-l1"], bossLevelId: "w2-boss" },
    { worldId: "world-03", levelIds: ["w3-l1"], bossLevelId: "w3-boss" },
    { worldId: "world-04", levelIds: ["w4-l1"], bossLevelId: "w4-boss" },
    { worldId: "world-05", levelIds: ["w5-l1"], bossLevelId: "w5-boss" },
    { worldId: "world-06", levelIds: ["w6-l1"], bossLevelId: "w6-boss" },
  ];
  const bands: PlacementBoundaryBand[] = [
    { boundaryId: "gate-1", minMiniLabScore01: 0.7 },
    { boundaryId: "gate-2", minMiniLabScore01: 0.7 },
    { boundaryId: "gate-3", minMiniLabScore01: 0.8 },
  ];
  const result = (
    boundaryId: string,
    unlocksWorldId: string,
    miniLabScore01: number,
    mcScore01?: number,
  ): PlacementBoundaryResult => ({ boundaryId, unlocksWorldId, miniLabScore01, mcScore01 });

  it("verdicts come from mini-lab scores against their bands (inclusive boundary)", () => {
    const verdicts = evaluateBoundaries(
      [result("gate-1", "world-02", 0.7), result("gate-2", "world-03", 0.69), result("gate-3", "world-04", 0.8)],
      bands,
    );
    expect(verdicts).toEqual({ "gate-1": true, "gate-2": false, "gate-3": true });
  });

  it("MC scores contribute ZERO band movement: identical mini-labs, opposite MC, identical outcome", () => {
    const aced = [
      result("gate-1", "world-02", 0.9, 1),
      result("gate-2", "world-03", 0.4, 1), // perfect MC cannot rescue a failed mini-lab
      result("gate-3", "world-04", 0.1, 1),
    ];
    const flunked = [
      result("gate-1", "world-02", 0.9, 0),
      result("gate-2", "world-03", 0.4, 0),
      result("gate-3", "world-04", 0.1, 0),
    ];
    expect(evaluateBoundaries(aced, bands)).toEqual(evaluateBoundaries(flunked, bands));
    expect(recommendWorldFromBoundaries(aced, bands, structure5)).toBe(
      recommendWorldFromBoundaries(flunked, bands, structure5),
    );
    // …and a perfect mini-lab with zero MC still proves its boundary:
    const performanceOnly = [result("gate-1", "world-02", 0.95, 0)];
    expect(evaluateBoundaries(performanceOnly, bands)).toEqual({ "gate-1": true });
  });

  it("recommendation walks boundaries in order and stops at the first unproven one", () => {
    const twoProven = [
      result("gate-1", "world-02", 0.9),
      result("gate-2", "world-03", 0.75),
      result("gate-3", "world-04", 0.5),
    ];
    expect(recommendWorldFromBoundaries(twoProven, bands, structure5)).toBe("world-03");
    // A later proof never skips an unproven earlier gate:
    const gapInMiddle = [
      result("gate-1", "world-02", 0.9),
      result("gate-2", "world-03", 0.2),
      result("gate-3", "world-04", 1),
    ];
    expect(recommendWorldFromBoundaries(gapInMiddle, bands, structure5)).toBe("world-02");
    const noneProven = [result("gate-1", "world-02", 0.1)];
    expect(recommendWorldFromBoundaries(noneProven, bands, structure5)).toBe("world-01");
    expect(recommendWorldFromBoundaries([], bands, structure5)).toBe("world-01");
    expect(recommendWorldFromBoundaries(twoProven, bands, [])).toBeNull();
  });

  it("all boundaries proven places the learner at the last guarded world", () => {
    const all = [
      result("gate-1", "world-02", 1),
      result("gate-2", "world-03", 1),
      result("gate-3", "world-04", 1),
    ];
    expect(recommendWorldFromBoundaries(all, bands, structure5)).toBe("world-04");
  });
});
