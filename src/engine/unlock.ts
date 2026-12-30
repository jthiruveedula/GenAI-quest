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
 * Forked routes (panel M1-16): a world may split its waypoints into
 * a spine (sequential, all required) plus a fork group — chart any
 * `required` of the fork waypoints (2 of 3 in content) to satisfy the
 * boss gate's lab-complete condition. The uncharted fork waypoint
 * stays playable afterwards and still pays XP and grades. One
 * waypoint per world may carry a Surveyor's Shortcut variant marker
 * (same lab, tighter deterministic tolerances supplied by content;
 * the engine only carries the marker — see `waypointVariant`).
 * Worlds that declare no spine/fork split keep the original
 * sequential behaviour over `levelIds`, unchanged.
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

/** A fork group (M1-16): chart any `required` of these waypoints for the boss gate. */
export interface ForkGroup {
  levelIds: readonly LevelId[];
  /** How many fork waypoints must be charted (labs complete) for the boss gate. */
  required: number;
}

export interface WorldStructure {
  worldId: WorldId;
  /** ALL regular level ids in the world (boss NOT included) — spine + fork. */
  levelIds: readonly LevelId[];
  bossLevelId: LevelId;
  /**
   * Ordered spine waypoint ids (M1-16). When present (with `fork`),
   * the world is forked: spine waypoints unlock sequentially among
   * themselves, fork waypoints are chartable in any order. When
   * absent, `levelIds` is one sequential chain (the original rule).
   */
  spineLevelIds?: readonly LevelId[];
  /** The fork group, when the world is forked. */
  fork?: ForkGroup;
  /** Waypoints carrying a Surveyor's Shortcut variant (M1-16). */
  shortcutLevelIds?: readonly LevelId[];
}

export type QuestStructure = readonly WorldStructure[];

export interface WorldPartition {
  spine: readonly LevelId[];
  fork: readonly LevelId[];
  /** Fork waypoints that must be charted for the boss gate (0 when unforked). */
  forkRequired: number;
  forked: boolean;
}

/** Split a world into its spine/fork partition (legacy worlds: all spine). */
export function worldPartition(world: WorldStructure): WorldPartition {
  if (world.spineLevelIds === undefined && world.fork === undefined) {
    return { spine: world.levelIds, fork: [], forkRequired: 0, forked: false };
  }
  const fork = world.fork?.levelIds ?? [];
  const spine = world.spineLevelIds ?? world.levelIds.filter((id) => !fork.includes(id));
  return {
    spine,
    fork,
    forkRequired: world.fork?.required ?? fork.length,
    forked: true,
  };
}

export type WaypointVariant = "standard" | "surveyors-shortcut";

/**
 * The variant a waypoint carries (M1-16). A shortcut waypoint is the
 * same lab with tighter deterministic tolerances — content supplies
 * the tolerances and grades the artefact through the same graders;
 * the engine only carries this marker so map/player/grade surfaces
 * can stamp it.
 */
export function waypointVariant(
  structure: QuestStructure,
  worldId: WorldId,
  levelId: LevelId,
): WaypointVariant {
  const idx = worldIndex(structure, worldId);
  if (idx < 0) return "standard";
  return structure[idx].shortcutLevelIds?.includes(levelId) ? "surveyors-shortcut" : "standard";
}

export function isShortcutWaypoint(
  structure: QuestStructure,
  worldId: WorldId,
  levelId: LevelId,
): boolean {
  return waypointVariant(structure, worldId, levelId) === "surveyors-shortcut";
}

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

  const partition = worldPartition(world);
  if (partition.forked) {
    // Fork waypoints are chartable in any order once the world is open.
    if (partition.fork.includes(levelId)) return true;
    const spineIdx = partition.spine.indexOf(levelId);
    if (spineIdx < 0) return false;
    if (spineIdx === 0) return true;
    return getLevelState(p, partition.spine[spineIdx - 1]).challengePassed;
  }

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
  const partition = worldPartition(world);
  if (partition.forked) {
    // Boss gate (M1-16) = every spine lab charted + the fork quota.
    const spineDone = partition.spine.every((id) => getLevelState(p, id).labCompleted);
    if (!spineDone) return false;
    const forkCharted = partition.fork.filter((id) => getLevelState(p, id).labCompleted).length;
    return forkCharted >= partition.forkRequired;
  }
  return world.levelIds.every((id) => getLevelState(p, id).labCompleted);
}

/**
 * Derived display status for a level (stored state wins once earned).
 * A passed challenge whose lab was never worked reads as in progress:
 * the boss gate still counts that lab as missing, so the map must too.
 */
export function deriveLevelStatus(
  p: ProgressV1,
  structure: QuestStructure,
  worldId: WorldId,
  levelId: LevelId,
): "locked" | "available" | "in-progress" | "completed" {
  const stored = p.levels[levelId];
  if (stored) {
    if (stored.status === "completed") return stored.labCompleted ? "completed" : "in-progress";
    if (stored.status === "in-progress") return "in-progress";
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
