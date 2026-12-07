import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import { RANKS, nextRank, rankForProgress, rankForXp, xpToNextRank } from "../../../src/engine/ranks";

describe("ranks: thresholds derive from lifetimeXp only", () => {
  it("maps every threshold boundary exactly", () => {
    expect(rankForXp(0).name).toBe("Novice");
    expect(rankForXp(299).name).toBe("Novice");
    expect(rankForXp(300).name).toBe("Apprentice");
    expect(rankForXp(799).name).toBe("Apprentice");
    expect(rankForXp(800).name).toBe("Prompt Crafter");
    expect(rankForXp(1500).name).toBe("Context Engineer");
    expect(rankForXp(2300).name).toBe("Retrieval Ranger");
    expect(rankForXp(3100).name).toBe("Agent Wrangler");
    expect(rankForXp(3900).name).toBe("Production Operator");
    expect(rankForXp(4499).name).toBe("Production Operator");
    expect(rankForXp(4500).name).toBe("GenAI Architect");
    expect(rankForXp(99999).name).toBe("GenAI Architect");
  });

  it("thresholds are strictly increasing data", () => {
    for (let i = 1; i < RANKS.length; i += 1) {
      expect(RANKS[i].minLifetimeXp).toBeGreaterThan(RANKS[i - 1].minLifetimeXp);
    }
  });

  it("nextRank / xpToNextRank", () => {
    expect(nextRank(0)?.name).toBe("Apprentice");
    expect(xpToNextRank(0)).toBe(300);
    expect(xpToNextRank(299)).toBe(1);
    expect(nextRank(4500)).toBeNull();
    expect(xpToNextRank(4500)).toBe(0);
  });

  it("spendable xp is irrelevant: a save with xp spent down keeps its rank", () => {
    const base = createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));
    const p = { ...base, xp: 0, lifetimeXp: 1500 };
    expect(rankForProgress(p).name).toBe("Context Engineer");
  });

  it("GenAI Architect is held at Production Operator until all bosses pass", () => {
    const base = createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));
    const worlds = ["world-01", "world-02"];
    const almost = { ...base, lifetimeXp: 5000, bossesPassed: ["world-01"] };
    expect(rankForProgress(almost, worlds).name).toBe("Production Operator");
    const done = { ...base, lifetimeXp: 5000, bossesPassed: ["world-01", "world-02"] };
    expect(rankForProgress(done, worlds).name).toBe("GenAI Architect");
    // Without the world list, the pure XP mapping applies.
    expect(rankForProgress(almost).name).toBe("GenAI Architect");
  });
});
