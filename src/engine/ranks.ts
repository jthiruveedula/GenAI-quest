/**
 * Ranks — GenAI Quest M1-T3, revised by the panel fix wave (M1-1).
 *
 * Rank is DERIVED from `lifetimeXp` only and is never stored (§6.2), so
 * an XP-rule change can never strand a save. Thresholds are data here.
 *
 * The ladder is the Latent Atlas cartographer ladder from
 * docs/design/design-system.md §7 — Novice Mapper → Wayfinder →
 * Surveyor → Chartwright → Atlas Keeper → Grand Cartographer of the
 * Latent Atlas. The Creative Panel synthesis (M1-1) ruled this ladder
 * replaces the earlier generic ladder in architecture §7.1: the names
 * ARE the identity, and there is exactly one rank string source — this
 * file. Thresholds are tuned against the game's XP supply (a world is
 * worth ~680–840 XP per the content validator): roughly one promotion
 * per world charted. Retuned by panel R2 Finding 2 against World 1's
 * EXACT supply (780 XP): Wayfinder 290 fires on the L5 challenge pass
 * (the spine path's cumulative at that beat — at 300 it fired on an
 * automatic lab tick instead), and Surveyor 780 fires on the boss
 * pass itself for every completer, instead of sitting 20 XP past the
 * world's entire supply where only opener luck could reach it.
 *
 * The top rank carries one extra condition (panel M1-1 / FULL-1
 * direction): `rankForXp` is the pure XP mapping (the §6.2 contract),
 * but `rankForProgress` additionally requires EVERY world's boss to be
 * passed before Grand Cartographer is granted, when the caller
 * supplies the world list. Until then the learner is held at Atlas
 * Keeper. XP alone never confers the final title.
 */

import type { ProgressV1 } from "../storage/progress";

export interface Rank {
  name: string;
  minLifetimeXp: number;
}

export const RANKS: readonly Rank[] = [
  { name: "Novice Mapper", minLifetimeXp: 0 },
  { name: "Wayfinder", minLifetimeXp: 290 },
  { name: "Surveyor", minLifetimeXp: 780 },
  { name: "Chartwright", minLifetimeXp: 1500 },
  { name: "Atlas Keeper", minLifetimeXp: 2300 },
  { name: "Grand Cartographer of the Latent Atlas", minLifetimeXp: 3100 },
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
 * Rank for an actual save: XP mapping, plus the top-rank condition —
 * Grand Cartographer also requires all worlds' bosses passed.
 * `worldIds` is the full ordered world list from content; without it
 * the boss requirement cannot be verified and the pure XP mapping is
 * returned.
 */
export function rankForProgress(p: ProgressV1, worldIds?: readonly string[]): Rank {
  const byXp = rankForXp(p.lifetimeXp);
  if (byXp.name !== TOP_RANK.name || worldIds === undefined || worldIds.length === 0) {
    return byXp;
  }
  const allBosses = worldIds.every((w) => p.bossesPassed.includes(w));
  if (allBosses) return byXp;
  return RANKS[RANKS.length - 2]; // held at Atlas Keeper
}
