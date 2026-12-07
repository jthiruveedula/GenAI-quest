/**
 * Ranks — GenAI Quest M1-T3. Architecture §7.1.
 *
 * Rank is DERIVED from `lifetimeXp` only and is never stored (§6.2), so
 * an XP-rule change can never strand a save. Thresholds are data here.
 *
 * §7.1 annotates the top rank "GenAI Architect 4,500 (all worlds +
 * all bosses)". `rankForXp` implements the pure XP mapping (the §6.2
 * contract); `rankForProgress` adds the conservative reading of the
 * annotation: the Architect title is held at Production Operator
 * until every world's boss is passed. Both are pure and tested.
 */

import type { ProgressV1 } from "../storage/progress";

export interface Rank {
  name: string;
  minLifetimeXp: number;
}

export const RANKS: readonly Rank[] = [
  { name: "Novice", minLifetimeXp: 0 },
  { name: "Apprentice", minLifetimeXp: 300 },
  { name: "Prompt Crafter", minLifetimeXp: 800 },
  { name: "Context Engineer", minLifetimeXp: 1500 },
  { name: "Retrieval Ranger", minLifetimeXp: 2300 },
  { name: "Agent Wrangler", minLifetimeXp: 3100 },
  { name: "Production Operator", minLifetimeXp: 3900 },
  { name: "GenAI Architect", minLifetimeXp: 4500 },
];

export const TOP_RANK: Rank = RANKS[RANKS.length - 1];

/** The rank a lifetime XP total earns, by thresholds alone. */
export function rankForXp(lifetimeXp: number): Rank {
  let current: Rank = RANKS[0];
  for (const rank of RANKS) {
    if (lifetimeXp >= rank.minLifetimeXp) current = rank;
  }
  return current;
}

/** The next rank above `lifetimeXp`, or null at the top. */
export function nextRank(lifetimeXp: number): Rank | null {
  for (const rank of RANKS) {
    if (lifetimeXp < rank.minLifetimeXp) return rank;
  }
  return null;
}

/** XP still needed for the next rank (0 at the top). */
export function xpToNextRank(lifetimeXp: number): number {
  const next = nextRank(lifetimeXp);
  return next === null ? 0 : next.minLifetimeXp - lifetimeXp;
}

/**
 * Rank for an actual save: XP mapping, plus the §7.1 annotation that
 * GenAI Architect also requires all worlds + all bosses. `worldIds`
 * is the full ordered world list from content; without it the boss
 * requirement cannot be verified and the pure XP mapping is returned.
 */
export function rankForProgress(p: ProgressV1, worldIds?: readonly string[]): Rank {
  const byXp = rankForXp(p.lifetimeXp);
  if (byXp.name !== TOP_RANK.name || worldIds === undefined || worldIds.length === 0) {
    return byXp;
  }
  const allBosses = worldIds.every((w) => p.bossesPassed.includes(w));
  if (allBosses) return byXp;
  return RANKS[RANKS.length - 2]; // held at Production Operator
}
