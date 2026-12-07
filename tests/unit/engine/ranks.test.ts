import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import { RANKS, nextRank, rankForProgress, rankForXp, xpToNextRank } from "../../../src/engine/ranks";

describe("ranks: the Atlas ladder derives from lifetimeXp only (M1-1)", () => {
  it("is exactly the 6-rank cartographer ladder from design-system §7", () => {
    expect(RANKS.map((r) => r.name)).toEqual([
      "Novice Mapper",
      "Wayfinder",
      "Surveyor",
      "Chartwright",
      "Atlas Keeper",
      "Grand Cartographer of the Latent Atlas",
    ]);
  });

  it("maps every threshold boundary exactly", () => {
    expect(rankForXp(0).name).toBe("Novice Mapper");
    expect(rankForXp(289).name).toBe("Novice Mapper");
    expect(rankForXp(290).name).toBe("Wayfinder");
    expect(rankForXp(779).name).toBe("Wayfinder");
    expect(rankForXp(780).name).toBe("Surveyor");
    expect(rankForXp(1499).name).toBe("Surveyor");
    expect(rankForXp(1500).name).toBe("Chartwright");
    expect(rankForXp(2299).name).toBe("Chartwright");
    expect(rankForXp(2300).name).toBe("Atlas Keeper");
    expect(rankForXp(3099).name).toBe("Atlas Keeper");
    expect(rankForXp(3100).name).toBe("Grand Cartographer of the Latent Atlas");
    expect(rankForXp(99999).name).toBe("Grand Cartographer of the Latent Atlas");
  });

  it("thresholds are strictly increasing data", () => {
    for (let i = 1; i < RANKS.length; i += 1) {
      expect(RANKS[i].minLifetimeXp).toBeGreaterThan(RANKS[i - 1].minLifetimeXp);
    }
  });

  it("nextRank / xpToNextRank", () => {
    expect(nextRank(0)?.name).toBe("Wayfinder");
    expect(xpToNextRank(0)).toBe(290);
    expect(xpToNextRank(289)).toBe(1);
    expect(nextRank(3100)).toBeNull();
    expect(xpToNextRank(3100)).toBe(0);
  });

  it("R2 retune: rank-ups land on World 1's earned beats, not past its supply", () => {
    // W1's exact XP supply is 780 (panel R2 Finding 2): a clean full
    // clear — boss pass included — must reach Surveyor on the boss
    // pass itself, with zero opener luck involved.
    expect(rankForXp(780).name).toBe("Surveyor");
    // The spine path's cumulative at the L5 challenge pass is exactly
    // 290: Wayfinder fires on that earned pass, not on a lab tick.
    expect(rankForXp(290).name).toBe("Wayfinder");
    expect(rankForXp(289).name).toBe("Novice Mapper");
  });

  it("spendable xp is irrelevant: a save with xp spent down keeps its rank", () => {
    const base = createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));
    const p = { ...base, xp: 0, lifetimeXp: 1500 };
    expect(rankForProgress(p).name).toBe("Chartwright");
  });

  it("Grand Cartographer is held at Atlas Keeper until ALL bosses pass", () => {
    const base = createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));
    const worlds = ["world-01", "world-02", "world-03"];
    const almost = { ...base, lifetimeXp: 5000, bossesPassed: ["world-01", "world-03"] };
    expect(rankForProgress(almost, worlds).name).toBe("Atlas Keeper");
    const none = { ...base, lifetimeXp: 5000, bossesPassed: [] };
    expect(rankForProgress(none, worlds).name).toBe("Atlas Keeper");
    const done = { ...base, lifetimeXp: 5000, bossesPassed: ["world-01", "world-02", "world-03"] };
    expect(rankForProgress(done, worlds).name).toBe("Grand Cartographer of the Latent Atlas");
    // Without the world list, the pure XP mapping applies.
    expect(rankForProgress(almost).name).toBe("Grand Cartographer of the Latent Atlas");
    // Below the XP threshold the boss condition is irrelevant.
    const lowXp = { ...base, lifetimeXp: 2300, bossesPassed: ["world-01", "world-02", "world-03"] };
    expect(rankForProgress(lowXp, worlds).name).toBe("Atlas Keeper");
  });
});
