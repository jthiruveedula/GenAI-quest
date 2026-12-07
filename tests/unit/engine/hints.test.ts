import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import {
  BOSS_HINT_COSTS,
  hintCostForTier,
  nextHintTier,
  purchaseHint,
  purchasedHintTiers,
} from "../../../src/engine/hints";

function withXp(xp: number): ProgressV1 {
  const base = createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));
  return { ...base, xp, lifetimeXp: xp };
}

describe("hints: costs (§7.4)", () => {
  it("level tiers cost 10 / 25 / 50, boss tiers 10 / 25 / 50 / 75", () => {
    expect([1, 2, 3].map((t) => hintCostForTier(t, false))).toEqual([10, 25, 50]);
    expect([1, 2, 3, 4].map((t) => hintCostForTier(t, true))).toEqual([10, 25, 50, 75]);
    expect(hintCostForTier(4, false)).toBeNull();
    expect(hintCostForTier(5, true)).toBeNull();
    expect(hintCostForTier(0, false)).toBeNull();
  });

  it("regression: boss hint cost table has exactly 4 tiers (boss content authors 4)", () => {
    expect(BOSS_HINT_COSTS).toHaveLength(4);
    expect(BOSS_HINT_COSTS).toEqual([10, 25, 50, 75]);
  });

  it("boss ladder exhausts after 4 purchases — no purchasable empty tier 5", () => {
    let p = withXp(1000);
    for (let i = 0; i < 4; i += 1) {
      const r = purchaseHint(p, "w1-boss", { isBoss: true });
      if (r.status !== "purchased") throw new Error("unreachable");
      p = r.progress;
    }
    expect(purchasedHintTiers(p, "w1-boss")).toEqual([1, 2, 3, 4]);
    expect(purchaseHint(p, "w1-boss", { isBoss: true }).status).toBe("exhausted");
  });

  it("purchases happen in order and deduct spendable XP only", () => {
    const p0 = withXp(100);
    const r1 = purchaseHint(p0, "w1-l1");
    expect(r1).toMatchObject({ status: "purchased", tier: 1, costCharged: 10, waived: false });
    if (r1.status !== "purchased") throw new Error("unreachable");
    expect(r1.progress.xp).toBe(90);
    expect(r1.progress.lifetimeXp).toBe(100); // spending never touches lifetime

    const r2 = purchaseHint(r1.progress, "w1-l1");
    expect(r2).toMatchObject({ status: "purchased", tier: 2, costCharged: 25, waived: false });
    if (r2.status !== "purchased") throw new Error("unreachable");
    expect(purchasedHintTiers(r2.progress, "w1-l1")).toEqual([1, 2]);
    expect(nextHintTier(r2.progress, "w1-l1", false)).toBe(3);
  });

  it("persists per level: re-entering never re-charges tier 1", () => {
    const p0 = withXp(100);
    const once = purchaseHint(p0, "w1-l1");
    if (once.status !== "purchased") throw new Error("unreachable");
    const again = purchaseHint(once.progress, "w1-l1");
    // The next purchase is tier 2, not tier 1 again.
    expect(again).toMatchObject({ status: "purchased", tier: 2 });
  });

  it("levels are independent; boss levels get the 4-tier ladder", () => {
    const p0 = withXp(500);
    const a = purchaseHint(p0, "w1-l1");
    if (a.status !== "purchased") throw new Error("unreachable");
    expect(nextHintTier(a.progress, "w1-l2", false)).toBe(1);
    expect(nextHintTier(a.progress, "w1-l1", true)).toBe(2); // same purchases, longer ladder
  });

  it("exhaustion: after all tiers, purchase reports exhausted and changes nothing", () => {
    let p = withXp(1000);
    for (let i = 0; i < 3; i += 1) {
      const r = purchaseHint(p, "w1-l1");
      if (r.status !== "purchased") throw new Error("unreachable");
      p = r.progress;
    }
    const r = purchaseHint(p, "w1-l1");
    expect(r.status).toBe("exhausted");
    expect(r.progress).toBe(p);
  });
});

describe("hints: the waiver rule (§7.4 — never lock a broke learner out of help)", () => {
  it("XP below cost: hint is given, cost waived, XP untouched, tier recorded", () => {
    const p0 = withXp(5); // tier 1 costs 10
    const r = purchaseHint(p0, "w1-l1");
    expect(r).toMatchObject({ status: "purchased", tier: 1, costCharged: 0, waived: true });
    if (r.status !== "purchased") throw new Error("unreachable");
    expect(r.progress.xp).toBe(5);
    expect(purchasedHintTiers(r.progress, "w1-l1")).toEqual([1]);
    // Next purchase is tier 2 (also waived at this balance) — no free re-buys of tier 1.
    const r2 = purchaseHint(r.progress, "w1-l1");
    expect(r2).toMatchObject({ status: "purchased", tier: 2, costCharged: 0, waived: true });
  });

  it("XP exactly equal to cost is affordable (not waived)", () => {
    const r = purchaseHint(withXp(10), "w1-l1");
    expect(r).toMatchObject({ status: "purchased", tier: 1, costCharged: 10, waived: false });
    if (r.status !== "purchased") throw new Error("unreachable");
    expect(r.progress.xp).toBe(0);
  });

  it("a partially affordable ladder charges what it can, then waives", () => {
    let p = withXp(30);
    const r1 = purchaseHint(p, "w1-l1"); // 10 → xp 20
    if (r1.status !== "purchased") throw new Error("unreachable");
    p = r1.progress;
    const r2 = purchaseHint(p, "w1-l1"); // 25 > 20 → waived
    expect(r2).toMatchObject({ tier: 2, costCharged: 0, waived: true });
  });
});
