/**
 * Badges — GenAI Quest M1-T3. Architecture §7.5.
 *
 * Badges are DATA + pure predicates over `ProgressV1`, evaluated after
 * every save by the caller. Earning is idempotent: an earned badge
 * keeps its original `earnedAt` forever.
 *
 * - Per-boss badge: `boss-<worldId>` — the boss pass itself earns it
 *   (including a placement boss-skip pass, §7.2).
 * - Per-world completion badge: `world-complete-<worldId>` — every
 *   regular level's challenge passed AND the boss passed. Needs the
 *   quest structure (level lists live in content, not in the save).
 * - Cross-cutting artefact badges: First Real Embedding (the save's
 *   modelCache records a cached embedding model — the Tier A/B lab ran
 *   on-device), Injection Wall and Budget Hawk (artefact flags the
 *   feature layer supplies via context, since a defend-half pass /
 *   under-budget first attempt is not fully derivable from the save).
 */

import type { BadgeId, ProgressV1, WorldId } from "../storage/progress";
import { getLevelState } from "./xp";
import type { QuestStructure } from "./unlock";

export interface BadgeContext {
  /** Ordered quest structure, for per-world completion badges. */
  worlds?: QuestStructure;
  /** Artefact events the save alone cannot prove (feature-supplied). */
  flags?: {
    injectionDefendPassed?: boolean;
    budgetHawk?: boolean;
  };
}

export interface BadgeDef {
  id: BadgeId;
  name: string;
  description: string;
  predicate: (p: ProgressV1, ctx: BadgeContext) => boolean;
}

export function bossBadgeId(worldId: WorldId): BadgeId {
  return `boss-${worldId}`;
}

export function worldCompleteBadgeId(worldId: WorldId): BadgeId {
  return `world-complete-${worldId}`;
}

export const CROSS_BADGES: readonly BadgeDef[] = [
  {
    id: "first-real-embedding",
    name: "First Real Embedding",
    description: "Ran the embedding lab with a real on-device model (Tier A/B).",
    predicate: (p) => p.modelCache.embedding === "cached",
  },
  {
    id: "injection-wall",
    name: "Injection Wall",
    description: "Passed the defend half of the prompt-injection game.",
    predicate: (p, ctx) =>
      ctx.flags?.injectionDefendPassed === true ||
      Object.entries(p.levels).some(
        ([id, s]) => id.includes("injection") && s.challengePassed,
      ),
  },
  {
    id: "budget-hawk",
    name: "Budget Hawk",
    description: "Passed the cost lab under budget on the first attempt.",
    predicate: (p, ctx) =>
      ctx.flags?.budgetHawk === true ||
      Object.entries(p.levels).some(
        ([id, s]) => id.includes("cost") && s.challengePassed && s.attempts === 1,
      ),
  },
];

/** Build the full badge catalogue for a quest structure. */
export function buildBadgeDefs(worlds: QuestStructure = []): BadgeDef[] {
  const defs: BadgeDef[] = [];
  for (const world of worlds) {
    defs.push({
      id: bossBadgeId(world.worldId),
      name: `${world.worldId} Boss Down`,
      description: `Passed the ${world.worldId} boss challenge.`,
      predicate: (p) => p.bossesPassed.includes(world.worldId),
    });
    defs.push({
      id: worldCompleteBadgeId(world.worldId),
      name: `${world.worldId} Complete`,
      description: `Passed every level and the boss in ${world.worldId}.`,
      predicate: (p) =>
        p.bossesPassed.includes(world.worldId) &&
        world.levelIds.every((id) => getLevelState(p, id).challengePassed),
    });
  }
  return [...defs, ...CROSS_BADGES];
}

export interface BadgeEvaluation {
  progress: ProgressV1;
  /** Badges earned by THIS evaluation (empty when nothing changed). */
  newlyEarned: BadgeId[];
}

/**
 * Evaluate every badge predicate against a save. Already-earned badges
 * are never re-stamped or removed. Returns the input unchanged (same
 * reference) when nothing new is earned.
 */
export function evaluateBadges(
  p: ProgressV1,
  ctx: BadgeContext = {},
  nowIso: string,
): BadgeEvaluation {
  const defs = buildBadgeDefs(ctx.worlds ?? []);
  const newlyEarned: BadgeId[] = [];
  const badges = { ...p.badges };
  for (const def of defs) {
    if (badges[def.id] !== undefined) continue;
    if (def.predicate(p, ctx)) {
      badges[def.id] = nowIso;
      newlyEarned.push(def.id);
    }
  }
  if (newlyEarned.length === 0) return { progress: p, newlyEarned };
  return { progress: { ...p, badges }, newlyEarned };
}
