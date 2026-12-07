/**
 * Hints — GenAI Quest M1-T3. Architecture §7.4.
 *
 * Three tiers per level, purchasable IN ORDER, costing 10 / 25 / 50
 * spendable XP (bosses: four tiers at 10 / 25 / 50 / 75 — boss content
 * authors exactly 4 hint tiers, so the cost table must not sell a 5th).
 * Purchases persist per level in `hintsUsed` — leaving and returning
 * never re-charges. The waiver rule: if spendable XP < cost, the hint
 * is shown anyway with the cost waived — a broke learner is never
 * locked out of help. The waived tier is still recorded as purchased,
 * so the next tier is next (no infinite free re-buys, no re-charge).
 *
 * Spending deducts from `xp` only, never `lifetimeXp` (§7.1).
 * Pure: inputs are never mutated.
 */

import type { LevelId, ProgressV1 } from "../storage/progress";

export const HINT_COSTS: readonly number[] = [10, 25, 50];
export const BOSS_HINT_COSTS: readonly number[] = [10, 25, 50, 75];

export function hintCosts(isBoss: boolean): readonly number[] {
  return isBoss ? BOSS_HINT_COSTS : HINT_COSTS;
}

/** Cost of a 1-based tier, or null if the tier does not exist. */
export function hintCostForTier(tier: number, isBoss: boolean): number | null {
  const costs = hintCosts(isBoss);
  if (!Number.isInteger(tier) || tier < 1 || tier > costs.length) return null;
  return costs[tier - 1];
}

/** Tiers already purchased for a level (a copy; mutating it is harmless). */
export function purchasedHintTiers(p: ProgressV1, levelId: LevelId): number[] {
  return [...(p.hintsUsed[levelId] ?? [])];
}

/** The next purchasable 1-based tier, or null when all are owned. */
export function nextHintTier(p: ProgressV1, levelId: LevelId, isBoss: boolean): number | null {
  const owned = p.hintsUsed[levelId] ?? [];
  const costs = hintCosts(isBoss);
  for (let tier = 1; tier <= costs.length; tier += 1) {
    if (!owned.includes(tier)) return tier;
  }
  return null;
}

export type HintPurchaseResult =
  | {
      status: "purchased";
      tier: number;
      /** XP actually deducted (0 when waived). */
      costCharged: number;
      /** True when the learner could not afford the tier and it was given free (§7.4). */
      waived: boolean;
      progress: ProgressV1;
    }
  | { status: "exhausted"; progress: ProgressV1 };

/** Buy the next hint tier for a level, applying the §7.4 waiver rule. */
export function purchaseHint(
  p: ProgressV1,
  levelId: LevelId,
  opts: { isBoss?: boolean } = {},
): HintPurchaseResult {
  const isBoss = opts.isBoss ?? false;
  const tier = nextHintTier(p, levelId, isBoss);
  if (tier === null) return { status: "exhausted", progress: p };
  const cost = hintCostForTier(tier, isBoss) ?? 0;
  const waived = p.xp < cost;
  const costCharged = waived ? 0 : cost;
  const progress: ProgressV1 = {
    ...p,
    xp: p.xp - costCharged,
    hintsUsed: {
      ...p.hintsUsed,
      [levelId]: [...(p.hintsUsed[levelId] ?? []), tier],
    },
  };
  return { status: "purchased", tier, costCharged, waived, progress };
}
