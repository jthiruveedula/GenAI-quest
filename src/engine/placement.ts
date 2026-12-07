/**
 * Placement — GenAI Quest M1-T3. Architecture §7.6.
 *
 * The quiz CONTENT lives in content/placement.json (M1-T6); the
 * engine owns only the pure scoring/apply logic. `recommendWorld`
 * below is the original §7.6 score-band mapping, retained for
 * compatibility; panel M1-15 supersedes it with performance-first
 * boundary scoring (`evaluateBoundaries` /
 * `recommendWorldFromBoundaries`, bottom of this file), which is
 * what new placement UI must use. Placement never auto-completes levels and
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

/* ------------------------------------------------------------------ */
/* Performance-first placement (panel M1-15)                           */
/*                                                                     */
/* The panel replaced score-band placement: recognition (MC) evidence */
/* cannot carry a five-world inference. Placement is now 5 Gatekeeper  */
/* scenario mini-labs, one per world boundary, each graded by a real   */
/* grader kind on unseen data, plus ≤6 MC items used ONLY as a         */
/* within-bracket screen. The functions below are the engine part:     */
/* bands are defined over MINI-LAB scores per boundary, and MC scores  */
/* are accepted in the input shape but never read — the test suite     */
/* proves MC contributes zero band movement.                           */
/* ------------------------------------------------------------------ */

/** One boundary's placement evidence. */
export interface PlacementBoundaryResult {
  /** Boundary identifier, matching the band's `boundaryId`. */
  boundaryId: string;
  /** The world this boundary guards entry to. */
  unlocksWorldId: WorldId;
  /** The mini-lab's grader score01 — the ONLY score that moves bands. */
  miniLabScore01: number;
  /**
   * MC screen score for the same boundary. Carried for reporting and
   * the within-bracket screen only; scoring below never reads it.
   */
  mcScore01?: number;
}

/** A boundary band: the mini-lab score01 that proves the boundary. */
export interface PlacementBoundaryBand {
  boundaryId: string;
  minMiniLabScore01: number;
}

/** Per-boundary verdicts: proven (mini-lab met its band) or not. */
export function evaluateBoundaries(
  results: readonly PlacementBoundaryResult[],
  bands: readonly PlacementBoundaryBand[],
): Record<string, boolean> {
  const bandById = new Map(bands.map((b) => [b.boundaryId, b.minMiniLabScore01]));
  const verdicts: Record<string, boolean> = {};
  for (const result of results) {
    const threshold = bandById.get(result.boundaryId);
    verdicts[result.boundaryId] =
      threshold !== undefined &&
      Math.min(1, Math.max(0, result.miniLabScore01)) >= threshold;
  }
  return verdicts;
}

/**
 * Recommend a starting world from boundary evidence. Boundaries are
 * walked IN ORDER: the learner is placed into the world guarded by
 * the first boundary they did NOT prove — proof of a later boundary
 * never skips an unproven earlier one. All boundaries proven places
 * the learner into the last boundary's world (whose boss remains the
 * provisional proof, §7.6). No results at all → the first world.
 */
export function recommendWorldFromBoundaries(
  results: readonly PlacementBoundaryResult[],
  bands: readonly PlacementBoundaryBand[],
  structure: QuestStructure,
): WorldId | null {
  if (structure.length === 0) return null;
  if (results.length === 0) return structure[0].worldId;
  const verdicts = evaluateBoundaries(results, bands);
  for (const result of results) {
    if (verdicts[result.boundaryId] !== true) {
      // Placed into the world BEFORE the unproven boundary's world —
      // i.e. the world whose content the boundary was testing entry
      // beyond. If the boundary guards world N, placement is world
      // N's predecessor in the structure; when the boundary guards
      // the first world (or an unknown one), it is the first world.
      const idx = structure.findIndex((w) => w.worldId === result.unlocksWorldId);
      return idx > 0 ? structure[idx - 1].worldId : structure[0].worldId;
    }
  }
  return results[results.length - 1].unlocksWorldId;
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
