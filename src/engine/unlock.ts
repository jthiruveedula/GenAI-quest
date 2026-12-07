/**
 * Unlocking + placement skip — GenAI Quest M1-T3. Architecture §7.2, §7.6.
 *
 * Rules (locked):
 * - World 1 is always unlocked. World n+1 unlocks iff world n's boss
 *   is passed. XP is NEVER an unlock condition.
 * - Level n+1 in a world unlocks when level n's challenge passes.
 * - A boss may be ATTEMPTED once all its world's labs are complete
 *   (challenges may still be unpassed).
 * - Boss-skip: passing a world's boss cold (placement challenge, or a
 *   world already unlocked whose labs are done) marks the world
 *   skipped — its levels become available (not auto-completed, 0 XP)
 *   and the next world unlocks via `bossesPassed`.
 *
 * The engine never imports content files: callers pass the quest
 * structure (ordered worlds with ordered level ids + boss level id),
 * normally derived from content/worlds.json by the loader (M1-T5).
 *
 * Ambiguity flagged in the report: §7.2 says the lab-complete attempt
 * gate "is what makes the placement/boss-skip rule possible without a
 * separate code path", yet §7.6 offers a cold boss challenge to a
 * learner who has done none of that world's labs. Conservative
 * resolution here: `isBossAttemptable` takes an explicit
 * `viaPlacementChallenge` flag — the ONLY bypass of the lab gate —
 * rather than letting any navigation to a boss bypass it.
 */

import type { LevelId, ProgressV1, WorldId } from "../storage/progress";
import { getLevelState } from "./xp";

export interface WorldStructure {
  worldId: WorldId;
  /** Ordered regular level ids (boss NOT included). */
  levelIds: readonly LevelId[];
  bossLevelId: LevelId;
}

export type QuestStructure = readonly WorldStructure[];

function worldIndex(structure: QuestStructure, worldId: WorldId): number {
  return structure.findIndex((w) => w.worldId === worldId);
}

export function isWorldUnlocked(p: ProgressV1, structure: QuestStructure, worldId: WorldId): boolean {
  const idx = worldIndex(structure, worldId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  return p.bossesPassed.includes(structure[idx - 1].worldId);
}

export function isWorldSkipped(p: ProgressV1, worldId: WorldId): boolean {
  return p.placement?.skippedViaBoss.includes(worldId) ?? false;
}

export function isLevelUnlocked(
  p: ProgressV1,
  structure: QuestStructure,
  worldId: WorldId,
  levelId: LevelId,
): boolean {
  const idx = worldIndex(structure, worldId);
  if (idx < 0) return false;
  const world = structure[idx];
  const levelIdx = world.levelIds.indexOf(levelId);
  if (levelIdx < 0) return false;

  const stored = p.levels[levelId];
  if (stored && stored.status !== "locked") return true; // earned state is truth
  if (!isWorldUnlocked(p, structure, worldId)) return false;
  if (isWorldSkipped(p, worldId)) return true; // skipped: all levels available
  if (levelIdx === 0) return true;
  return getLevelState(p, world.levelIds[levelIdx - 1]).challengePassed;
}

export function isBossAttemptable(
  p: ProgressV1,
  structure: QuestStructure,
  worldId: WorldId,
  opts: { viaPlacementChallenge?: boolean } = {},
): boolean {
  const idx = worldIndex(structure, worldId);
  if (idx < 0) return false;
  if (p.bossesPassed.includes(worldId)) return true; // replays always allowed
  if (opts.viaPlacementChallenge === true) return true; // §7.6 proof challenge
  if (!isWorldUnlocked(p, structure, worldId)) return false;
  const world = structure[idx];
  return world.levelIds.every((id) => getLevelState(p, id).labCompleted);
}

/** Derived display status for a level (stored state wins once earned). */
export function deriveLevelStatus(
  p: ProgressV1,
  structure: QuestStructure,
  worldId: WorldId,
  levelId: LevelId,
): "locked" | "available" | "in-progress" | "completed" {
  const stored = p.levels[levelId];
  if (stored) {
    if (stored.status === "completed" || stored.status === "in-progress") return stored.status;
    if (stored.status === "available") return "available";
  }
  return isLevelUnlocked(p, structure, worldId, levelId) ? "available" : "locked";
}

/**
 * Record a world as skipped via a cold boss pass (§7.2). The caller
 * applies the actual boss pass via `passBoss` (xp.ts); this only
 * maintains `placement.skippedViaBoss`. If the learner never took the
 * placement quiz, a placement record is created with the skipped
 * world as the recommendation — the least-wrong representation the
 * §6.2 shape allows (flagged in the report).
 */
export function markWorldSkipped(
  p: ProgressV1,
  worldId: WorldId,
  nowIso: string,
  structure?: QuestStructure,
): ProgressV1 {
  if (isWorldSkipped(p, worldId)) return p;
  // A world the learner actually worked through is not a "skip": when
  // the structure is supplied, refuse to record a skip for a world
  // whose regular levels were passed the honest way.
  if (structure !== undefined) {
    const world = structure.find((w) => w.worldId === worldId);
    if (
      world !== undefined &&
      world.levelIds.some((id) => getLevelState(p, id).challengePassed)
    ) {
      return p;
    }
  }
  const placement = p.placement ?? {
    takenAt: nowIso,
    recommendedWorld: worldId,
    skippedViaBoss: [],
  };
  return {
    ...p,
    placement: { ...placement, skippedViaBoss: [...placement.skippedViaBoss, worldId] },
  };
}
