/**
 * Shared quest-structure builder (shell) — the ONE derivation of the
 * engine's QuestStructure from content (worlds.json + level files).
 * Map, world page, and player all consume this builder; nobody
 * re-derives structure locally.
 *
 * Fork fields (panel M1-16): a world's waypoints split into a spine
 * (level `role: "spine"`, sequential, all required for the boss gate)
 * plus a fork group (`role: "fork"`, chart any `route.forkQuota` of
 * them — the side surveys). The split is only declared when the world
 * carries a `route` in worlds.json AND both groups are non-empty;
 * otherwise the world keeps the engine's legacy sequential behaviour
 * over `levelIds`. A waypoint whose lab config carries a parseable
 * Surveyor's Shortcut variant is stamped in `shortcutLevelIds`.
 *
 * The pure core is `buildStructureFrom(worlds, levelsByWorld)`;
 * `buildStructure()` is the cache-backed convenience over the content
 * loader — it reflects whatever worlds have been loaded so far, so
 * callers must await the loader (`loadWorldLevelsAsync` /
 * `loadLevelsAsync`) before reading it, exactly as with the loader's
 * own sync accessors.
 */

import { levelsForWorld, loadWorlds } from "../content/loader";
import type { Level, WorldInfo } from "../content/types";
import {
  deriveLevelStatus,
  getLevelState,
  isBossAttemptable,
  isWorldUnlocked,
  worldPartition,
} from "../engine";
import type { QuestStructure, WorldStructure } from "../engine";
import type { ProgressV1 } from "../storage/progress";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Whether a level's lab config carries a Surveyor's Shortcut variant
 * the player can actually offer. Mirrors the acceptance gate of the
 * player's `parseShortcut` (player-lib) exactly — record variant,
 * record challenge, grader spec with a string `kind`, string prompt —
 * so the engine's shortcut marker and the player's shortcut offer can
 * never disagree about a waypoint.
 */
function hasShortcutVariant(level: Level): boolean {
  const raw = (level.lab.config as Record<string, unknown>).shortcutVariant;
  if (!isRecord(raw) || !isRecord(raw.challenge)) return false;
  const grader = raw.challenge.grader;
  if (!isRecord(grader) || typeof grader.kind !== "string") return false;
  return typeof raw.challenge.prompt === "string";
}

/**
 * Build the engine's QuestStructure from content, WITH the fork split.
 * `levelsByWorld` maps worldId → that world's levels (boss included);
 * worlds with no loaded content contribute an empty level list but keep
 * their position, so world indices (the unlock chain) stay correct.
 */
export function buildStructureFrom(
  worlds: readonly WorldInfo[],
  levelsByWorld: Readonly<Record<string, readonly Level[]>>,
): QuestStructure {
  return worlds.map((world) => {
    const levels = [...(levelsByWorld[world.id] ?? [])].sort((a, b) => a.order - b.order);
    const regular = levels.filter((l) => l.type === "level");
    const structure: WorldStructure = {
      worldId: world.id,
      levelIds: regular.map((l) => l.id),
      bossLevelId: world.bossId,
    };
    const spine = regular.filter((l) => l.role === "spine").map((l) => l.id);
    const forkLevels = regular.filter((l) => l.role === "fork");
    if (world.route && spine.length > 0 && forkLevels.length > 0) {
      structure.spineLevelIds = spine;
      structure.fork = {
        levelIds: forkLevels.map((l) => l.id),
        required: world.route.forkQuota,
      };
    }
    const shortcuts = regular.filter(hasShortcutVariant).map((l) => l.id);
    if (shortcuts.length > 0) structure.shortcutLevelIds = shortcuts;
    return structure;
  });
}

/**
 * The structure over the loader's current cache. Empty level lists for
 * worlds not yet loaded — await the async loader first (see header).
 */
export function buildStructure(): QuestStructure {
  const worlds = loadWorlds();
  const byWorld: Record<string, readonly Level[]> = {};
  for (const w of worlds) byWorld[w.id] = levelsForWorld(w.id);
  return buildStructureFrom(worlds, byWorld);
}

/* ------------------------------------------------------------------ */
/* Boss gate state (shared by map + world page)                        */
/* ------------------------------------------------------------------ */

/**
 * Where a world's Gatekeeper gate stands for a learner: the same
 * counts the boss player's locked-gate view itemises (spine labs
 * charted, fork branches charted against the quota), so the map, the
 * world page, and the player can never tell different stories about
 * the gate. `attemptable` is the engine's own verdict.
 */
export interface BossGateState {
  forked: boolean;
  passed: boolean;
  attemptable: boolean;
  spineCharted: number;
  spineTotal: number;
  forkCharted: number;
  forkTotal: number;
  /** Fork waypoints that must be charted for the gate (0 when unforked). */
  forkRequired: number;
}

export function bossGateState(
  progress: ProgressV1,
  structure: QuestStructure,
  worldId: string,
): BossGateState | null {
  const entry = structure.find((w) => w.worldId === worldId);
  if (!entry) return null;
  const partition = worldPartition(entry);
  const charted = (id: string) => getLevelState(progress, id).labCompleted;
  return {
    forked: partition.forked,
    passed: progress.bossesPassed.includes(worldId),
    attemptable: isBossAttemptable(progress, structure, worldId),
    spineCharted: partition.spine.filter(charted).length,
    spineTotal: partition.spine.length,
    forkCharted: partition.fork.filter(charted).length,
    forkTotal: partition.fork.length,
    forkRequired: partition.forkRequired,
  };
}

/* ------------------------------------------------------------------ */
/* Next objective (map hero, lamp, route fill)                         */
/* ------------------------------------------------------------------ */

export type NextObjective =
  | { kind: "gate"; worldId: string }
  | { kind: "level"; worldId: string; levelId: string }
  | { kind: "complete" };

/**
 * What the expedition does next, in the first unlocked territory whose
 * Gatekeeper still stands: face it once the gate is attemptable (an
 * unchosen fork branch never outranks the boss), otherwise the first
 * reachable, unfinished waypoint, spine before fork. A waypoint whose
 * challenge is passed but whose lab was never worked is unfinished: it
 * still holds the gate shut.
 * "complete" means no Gatekeeper is left standing.
 */
export function nextObjective(progress: ProgressV1, structure: QuestStructure): NextObjective {
  for (const entry of structure) {
    const { worldId } = entry;
    if (progress.bossesPassed.includes(worldId)) continue;
    if (!isWorldUnlocked(progress, structure, worldId)) continue;
    if (isBossAttemptable(progress, structure, worldId)) return { kind: "gate", worldId };
    const partition = worldPartition(entry);
    const status = (id: string) => deriveLevelStatus(progress, structure, worldId, id);
    const unfinished = (id: string) => status(id) === "available" || status(id) === "in-progress";
    const levelId = partition.spine.find(unfinished) ?? partition.fork.find(unfinished);
    return levelId ? { kind: "level", worldId, levelId } : { kind: "gate", worldId };
  }
  return { kind: "complete" };
}
