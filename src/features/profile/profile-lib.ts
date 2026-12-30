/**
 * Profile — pure derivations (GenAI Quest M1-T10).
 *
 * Everything the profile page shows is derived here from the save +
 * content, through the engine — the page renders, it never computes
 * its own truth. Rank strings come from engine/ranks.ts (the one
 * string source), grades from engine/grades.ts with the content's
 * own thresholds, badge names from engine/badges.ts data.
 */

import {
  buildBadgeDefs,
  dueConcepts,
  gradeForLevel,
  nextRank,
  rankForProgress,
  RANKS,
  type BadgeDef,
  type MasteryGrade,
  type QuestStructure,
} from "../../engine";
import { parseMastery } from "../../components/player/player-lib";
import type { Level } from "../../content/types";
import type { ImportResult, ProgressV1 } from "../../storage/progress";

/* ------------------------------------------------------------------ */
/* Rank ladder                                                         */
/* ------------------------------------------------------------------ */

export interface LadderRow {
  name: string;
  minLifetimeXp: number;
  state: "earned" | "current" | "ahead";
  /** XP still needed to reach this rung (0 when earned/current). */
  xpToGo: number;
}

/**
 * The Atlas ladder as the learner's standing: rungs below the
 * current rank are earned, the current rung is stamped, the rest are
 * ahead with their distance in XP. The top rung carries its extra
 * condition in the UI copy (Grand Cartographer also needs every
 * Gatekeeper passed — rankForProgress enforces it).
 */
export function ladderRows(progress: ProgressV1, worldIds: readonly string[]): LadderRow[] {
  const current = rankForProgress(progress, worldIds);
  const currentIdx = RANKS.findIndex((r) => r.name === current.name);
  return RANKS.map((rank, i) => ({
    name: rank.name,
    minLifetimeXp: rank.minLifetimeXp,
    state: i < currentIdx ? "earned" : i === currentIdx ? "current" : "ahead",
    xpToGo: Math.max(0, rank.minLifetimeXp - progress.lifetimeXp),
  }));
}

/** One-line standing summary for the profile header. */
export function standingLine(progress: ProgressV1, worldIds: readonly string[]): string {
  const rank = rankForProgress(progress, worldIds);
  const next = nextRank(progress.lifetimeXp);
  return next
    ? `${rank.name} · ${next.minLifetimeXp - progress.lifetimeXp} XP to ${next.name}`
    : `${rank.name} · top of the ladder`;
}

/* ------------------------------------------------------------------ */
/* Badges (survey seals)                                               */
/* ------------------------------------------------------------------ */

export interface BadgeRow {
  def: BadgeDef;
  earnedAt: string | null;
}

export function badgeRows(progress: ProgressV1, structure: QuestStructure): BadgeRow[] {
  return buildBadgeDefs(structure).map((def) => ({
    def,
    earnedAt: progress.badges[def.id] ?? null,
  }));
}

/* ------------------------------------------------------------------ */
/* Mastery grades                                                      */
/* ------------------------------------------------------------------ */

export interface GradeRow {
  levelId: string;
  title: string;
  worldId: string;
  passed: boolean;
  grade: MasteryGrade | null;
  bestScore01: number;
}

/** Per-level survey grades over the published levels, in syllabus order. */
export function gradeRows(progress: ProgressV1, levels: readonly Level[]): GradeRow[] {
  return levels.map((level) => {
    const state = progress.levels[level.id];
    return {
      levelId: level.id,
      title: level.title,
      worldId: level.worldId,
      passed: state?.challengePassed ?? false,
      grade: gradeForLevel(progress, level.id, parseMastery(level)?.thresholds),
      bestScore01: state?.bestScore01 ?? 0,
    };
  });
}

/**
 * The one territory whose grades start open: the first with charted
 * waypoints still unfinished, else the first unfinished one. A territory
 * whose Gatekeeper has fallen is finished.
 */
export function territoryInProgress(
  rows: readonly GradeRow[],
  bossesPassed: readonly string[],
): string | null {
  const open = rows.filter((row) => !bossesPassed.includes(row.worldId));
  const unfinished = [...new Set(open.filter((r) => !r.passed).map((r) => r.worldId))];
  const started = unfinished.find((id) => open.some((r) => r.worldId === id && r.passed));
  return started ?? unfinished[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Leitner review queue                                                */
/* ------------------------------------------------------------------ */

export interface DueRow {
  tag: string;
  box: number;
  dueOn: string;
  /** Whole days overdue (0 = due today). */
  overdueBy: number;
}

function dayDiff(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

/** Concepts due today or earlier, most-overdue first (engine order). */
export function dueRows(progress: ProgressV1, today: string): DueRow[] {
  return dueConcepts(progress, today).map((tag) => {
    const entry = progress.leitner[tag];
    return {
      tag,
      box: entry?.box ?? 1,
      dueOn: entry?.dueOn ?? today,
      overdueBy: Math.max(0, dayDiff(entry?.dueOn ?? today, today)),
    };
  });
}

/** Concepts tracked but not yet due — the queue's near horizon. */
export function upcomingRows(
  progress: ProgressV1,
  today: string,
): { tag: string; box: number; dueOn: string }[] {
  return Object.entries(progress.leitner)
    .filter(([, entry]) => entry.dueOn > today)
    .sort(([, a], [, b]) => a.dueOn.localeCompare(b.dueOn))
    .map(([tag, entry]) => ({ tag, box: entry.box, dueOn: entry.dueOn }));
}

/* ------------------------------------------------------------------ */
/* Save-file (export / import / reset)                                 */
/* ------------------------------------------------------------------ */

export const EXPORT_FILENAME = "genai-quest-progress.json";

/**
 * Honest learner-facing copy for every import outcome. A failed
 * import changes NOTHING (the store backs up before it replaces, and
 * rejects before it writes) — the copy says exactly what happened.
 */
export function importReasonMessage(result: ImportResult): string {
  if (result.ok) {
    return "Progress imported. Your chart now shows the imported survey — the previous save was backed up first.";
  }
  switch (result.reason) {
    case "invalid-json":
      return "That file is not valid JSON — it may be truncated or not a progress file at all. Nothing was changed.";
    case "wrong-app":
    case "wrong-kind":
      return "That file is not a GenAI Quest progress export. Nothing was changed.";
    case "unsupported-version":
      return "That export was made by a newer version of GenAI Quest. Update the app, then import again. Nothing was changed.";
    case "invalid-data":
      return "The progress data inside that file could not be read. Nothing was changed.";
    case "quota":
      return "Your browser refused the write (storage full). Free some space, then import again. Nothing was changed.";
    case "unavailable":
      return "Storage is unavailable in this browser session, so the import could not be saved. Nothing was changed.";
    default:
      return "The import did not complete. Nothing was changed.";
  }
}

/** Download a text file (the export envelope) — DOM-light helper. */
export function downloadTextFile(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
