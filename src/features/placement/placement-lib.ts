/**
 * Placement runner logic — GenAI Quest M1-T10 (panel M1-15, §7.6).
 *
 * Pure helpers between content/placement.json (v2) and the engine's
 * performance-first scoring. The rules that matter, enforced here and
 * proven in tests:
 *
 * - The survey is 5 Gatekeeper mini-labs, one per world boundary
 *   (world-01…world-05), each graded by its boundary grader kind on
 *   unseen data. A boundary is proven ONLY by its mini-lab score
 *   meeting the band in placement.json.
 * - MC items are a within-bracket SCREEN only: their scores are
 *   carried into the engine's result shape (which never reads them)
 *   and reported to the learner as a screen, never as evidence.
 * - The FIRST filed answer per item is the survey evidence. The
 *   game's no-attempt-cap rule still holds for practice — a learner
 *   may keep working an item — but the filed score is the one the
 *   verdict is computed from, exactly like a surveyor filing a
 *   measurement.
 * - Placement is offered only after Level 1 is complete (panel
 *   M1-14 / synthesis §2.5): never before the learner has touched a
 *   machine.
 * - Stopping early is legitimate: boundaries never attempted are
 *   simply absent from the evidence, and the engine's ordered walk
 *   places the learner at the last boundary they proved.
 */

import type { Lab, PlacementIndex, PlacementItem } from "../../content/types";
import {
  evaluateBoundaries,
  getLevelState,
  placementChallengeWorld,
  recommendWorldFromBoundaries,
  type PlacementBoundaryBand,
  type PlacementBoundaryResult,
  type QuestStructure,
} from "../../engine";
import type { GradeResult } from "../../graders/types";
import type { ProgressV1, WorldId } from "../../storage/progress";

/** One filed answer: the first graded result for an item is the evidence. */
export interface FiledEvidence {
  itemId: string;
  score01: number;
  pass: boolean;
}

/** File a graded result; an item already filed keeps its first result. */
export function fileEvidence(
  filed: ReadonlyMap<string, FiledEvidence>,
  itemId: string,
  result: Pick<GradeResult, "score01" | "pass">,
): Map<string, FiledEvidence> {
  const next = new Map(filed);
  if (!next.has(itemId)) {
    next.set(itemId, { itemId, score01: result.score01, pass: result.pass });
  }
  return next;
}

/** Boundary worlds in survey order (the bands define the order). */
export function boundaryWorldIds(index: PlacementIndex): string[] {
  return (index.bands ?? []).map((b) => b.worldId);
}

/**
 * The survey as an ordered step list: for each boundary, its
 * mini-lab first (the evidence), then that boundary's MC screen
 * items. Items whose world has no band are not part of the v2 survey.
 */
export function placementSteps(index: PlacementIndex): PlacementItem[] {
  const steps: PlacementItem[] = [];
  for (const worldId of boundaryWorldIds(index)) {
    const items = index.items.filter((i) => i.worldId === worldId);
    steps.push(...items.filter((i) => i.kind === "mini-lab"));
    steps.push(...items.filter((i) => i.kind === "multiple-choice"));
  }
  return steps;
}

/** The world a boundary guards entry to: the next world in the structure. */
export function unlocksWorldId(
  structure: QuestStructure,
  boundaryWorldId: string,
): WorldId | null {
  const idx = structure.findIndex((w) => w.worldId === boundaryWorldId);
  if (idx < 0 || idx + 1 >= structure.length) return null;
  return structure[idx + 1].worldId;
}

/**
 * Assemble the engine's boundary results from filed evidence.
 * Mini-lab scores are the only band input; the MC screen fraction is
 * attached for reporting (the engine never reads it — proven in
 * tests). Boundaries with no filed mini-lab are absent, which is
 * what makes an early stop place honestly.
 */
export function boundaryResults(
  index: PlacementIndex,
  filed: ReadonlyMap<string, FiledEvidence>,
  structure: QuestStructure,
): PlacementBoundaryResult[] {
  const results: PlacementBoundaryResult[] = [];
  for (const worldId of boundaryWorldIds(index)) {
    const miniLab = index.items.find(
      (i) => i.worldId === worldId && i.kind === "mini-lab",
    );
    if (!miniLab) continue;
    const evidence = filed.get(miniLab.id);
    if (!evidence) continue;
    const unlocks = unlocksWorldId(structure, worldId);
    if (unlocks === null) continue;

    const mcItems = index.items.filter(
      (i) => i.worldId === worldId && i.kind === "multiple-choice",
    );
    const mcFiled = mcItems
      .map((i) => filed.get(i.id))
      .filter((e): e is FiledEvidence => e !== undefined);
    const result: PlacementBoundaryResult = {
      boundaryId: worldId,
      unlocksWorldId: unlocks,
      miniLabScore01: evidence.score01,
    };
    if (mcItems.length > 0 && mcFiled.length > 0) {
      result.mcScore01 =
        mcFiled.filter((e) => e.pass).length / mcItems.length;
    }
    results.push(result);
  }
  return results;
}

/** Engine-shaped bands from the content's v2 band table. */
export function boundaryBands(index: PlacementIndex): PlacementBoundaryBand[] {
  return (index.bands ?? []).map((b) => ({
    boundaryId: b.worldId,
    minMiniLabScore01: b.minScore01,
  }));
}

export interface PlacementVerdict {
  /** True when at least one mini-lab was filed (something to record). */
  attempted: boolean;
  /** Per-boundary Proven verdicts, keyed by boundary world id. */
  verdicts: Record<string, boolean>;
  /** The engine's recommended starting world (null without a structure). */
  recommendedWorld: WorldId | null;
  /** The world whose Gatekeeper may be challenged to prove the skip. */
  challengeWorld: WorldId | null;
  results: PlacementBoundaryResult[];
}

/** The full verdict: engine functions only — the runner adds no scoring. */
export function placementVerdict(
  index: PlacementIndex,
  filed: ReadonlyMap<string, FiledEvidence>,
  structure: QuestStructure,
): PlacementVerdict {
  const results = boundaryResults(index, filed, structure);
  const bands = boundaryBands(index);
  const recommendedWorld = recommendWorldFromBoundaries(results, bands, structure);
  return {
    attempted: results.length > 0,
    verdicts: evaluateBoundaries(results, bands),
    recommendedWorld,
    challengeWorld:
      recommendedWorld !== null
        ? placementChallengeWorld(recommendedWorld, structure)
        : null,
    results,
  };
}

/**
 * The placement gate (panel M1-14): the survey is offered only once
 * the first level of World 1 is complete — the learner has touched a
 * machine and charted a waypoint. Before that, the door does not
 * exist.
 */
export function placementAvailable(
  progress: ProgressV1,
  structure: QuestStructure,
): boolean {
  const first = structure[0];
  if (!first || first.levelIds.length === 0) return false;
  return getLevelState(progress, first.levelIds[0]).challengePassed;
}

/**
 * Build the Lab object a mini-lab item runs in. Only labTypes with a
 * registered component are mounted by the runner; the tokenizer trial
 * additionally needs its trial sentence as the machine's starter text
 * (the lab's own config key), so the learner operates the real
 * machine on the trial's unseen text.
 */
export function labForItem(item: PlacementItem): Lab | null {
  if (item.kind !== "mini-lab" || !item.labType) return null;
  const config: Record<string, unknown> = { ...(item.config ?? {}) };
  if (item.labType === "tokenizer" && typeof config.text === "string") {
    config.starterText = config.text;
    config.simulatedDataLabel =
      "Real GPT-2 tokenizer — the same machine as Waypoint 2 of the Token Coast";
  }
  if (typeof config.simulatedDataLabel !== "string") {
    config.simulatedDataLabel = "Gatekeeper trial — worked on the live machine";
  }
  return {
    labType: item.labType,
    title: item.prompt.split(".")[0] ?? "Gatekeeper trial",
    instructions: item.prompt,
    config: config as Lab["config"],
    completableOffline: true,
  };
}

/** labTypes the runner mounts as live machines (registered in M1). */
export const MOUNTED_LAB_TYPES: ReadonlySet<string> = new Set([
  "tokenizer",
  "sampling-visualizer",
]);

/** True when this mini-lab runs in a mounted lab component. */
export function itemHasMountedLab(item: PlacementItem): boolean {
  return (
    item.kind === "mini-lab" &&
    item.labType !== undefined &&
    MOUNTED_LAB_TYPES.has(item.labType)
  );
}
