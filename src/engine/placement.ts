/**
 * Placement — GenAI Quest M1-T3. Architecture §7.6.
 *
 * The quiz CONTENT (12–15 items + scoring bands) lives in
 * content/placement.json (M1-T6); the engine owns only the pure
 * scoring/apply logic. Placement never auto-completes levels and
 * never awards XP or badges — it grants position only. The result
 * offers exactly two actions: start at the recommended world, or
 * challenge the previous world's boss to prove it (the boss-skip
 * path in unlock.ts, gated by `viaPlacementChallenge`).
 */

import type { ProgressV1, WorldId } from "../storage/progress";
import type { QuestStructure } from "./unlock";

export interface PlacementBand {
  /** Minimum score01 (0..1, inclusive) for this band. */
  minScore01: number;
  worldId: WorldId;
}

/**
 * Map a placement score to a recommended starting world. Bands may be
 * supplied in any order; the highest band whose threshold the score
 * meets wins. Scores below every band fall back to the first world.
 */
export function recommendWorld(
  score01: number,
  bands: readonly PlacementBand[],
  structure: QuestStructure,
): WorldId | null {
  if (structure.length === 0) return null;
  const sorted = [...bands].sort((a, b) => b.minScore01 - a.minScore01);
  for (const band of sorted) {
    if (score01 >= band.minScore01) return band.worldId;
  }
  return structure[0].worldId;
}

/**
 * Record a placement result. Prior `skippedViaBoss` entries are
 * preserved — retaking the quiz must not erase earned skips.
 */
export function applyPlacementResult(
  p: ProgressV1,
  recommendedWorld: WorldId,
  nowIso: string,
): ProgressV1 {
  return {
    ...p,
    placement: {
      takenAt: nowIso,
      recommendedWorld,
      skippedViaBoss: p.placement?.skippedViaBoss ?? [],
    },
  };
}

/**
 * The world whose boss the learner may challenge to prove the
 * placement (the world BEFORE the recommended one), or null when the
 * recommendation is the first world — there is nothing to prove.
 */
export function placementChallengeWorld(
  recommendedWorld: WorldId,
  structure: QuestStructure,
): WorldId | null {
  const idx = structure.findIndex((w) => w.worldId === recommendedWorld);
  if (idx <= 0) return null;
  return structure[idx - 1].worldId;
}
