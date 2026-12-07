/**
 * Mastery Grades — GenAI Quest panel item M1-17.
 *
 * Every passed challenge also earns a survey grade — C / B / A / S —
 * derived PURELY from the artefact quality the graders already
 * produce: the level's `bestScore01` (recall, faults found, cost vs
 * par, steps — whatever the challenge's grader folded into its
 * score). Grades never derive from attempts or time.
 *
 * Thresholds are content data (M1-17: per-challenge thresholds are
 * supplied by content, T6); this module owns the derivation and a
 * default ladder. Because grades derive from `bestScore01`, a replay
 * that improves the artefact raises the grade while paying 0 XP —
 * the anti-farming rule (§6.4) is untouched: standing can grow,
 * currency cannot.
 *
 * Nothing is gated by grade: no spine content, boss, or world ever
 * requires a grade (M1-17 acceptance). Grades feed the waypoint and
 * boss-gate display and The Chart's artefact block (M1-11).
 *
 * The S rule (panel R2 Finding 1): where content sets the S and A
 * cutoffs equal — the boss pattern, { B: 0.8, A: 1.0, S: 1.0 } — the
 * score alone cannot separate them, and the boss mastery note
 * separates them by EXTRAS: S additionally requires that no graded
 * attempt on the level ever banked false selections
 * (`LevelState.extrasBanked === false`). `gradeForLevel` applies
 * that rule uniformly: a score-derived S with extras banked reads
 * as A. A clean perfect score still earns S.
 */

import type { LevelId, ProgressV1 } from "../storage/progress";
import { getLevelState } from "./xp";

export type MasteryGrade = "C" | "B" | "A" | "S";

/** score01 cutoffs for S / A / B. Anything passing below B is a C. */
export interface GradeThresholds {
  s: number;
  a: number;
  b: number;
}

export const DEFAULT_GRADE_THRESHOLDS: GradeThresholds = { s: 0.95, a: 0.85, b: 0.7 };

/** Grades in ascending order of standing (for comparisons/sorting). */
export const GRADE_ORDER: readonly MasteryGrade[] = ["C", "B", "A", "S"];

function saneThresholds(t: GradeThresholds): GradeThresholds {
  const clamp = (v: number, fallback: number): number =>
    Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  const s = clamp(t.s, DEFAULT_GRADE_THRESHOLDS.s);
  const a = Math.min(clamp(t.a, DEFAULT_GRADE_THRESHOLDS.a), s);
  const b = Math.min(clamp(t.b, DEFAULT_GRADE_THRESHOLDS.b), a);
  return { s, a, b };
}

/**
 * The grade a score earns. Boundaries are inclusive: a score exactly
 * at a cutoff earns that cutoff's grade. Pure and total — identical
 * artefact ⇒ identical grade, across sessions and devices.
 */
export function masteryGrade(
  score01: number,
  thresholds: GradeThresholds = DEFAULT_GRADE_THRESHOLDS,
): MasteryGrade {
  const t = saneThresholds(thresholds);
  const score = Math.min(1, Math.max(0, score01));
  if (score >= t.s) return "S";
  if (score >= t.a) return "A";
  if (score >= t.b) return "B";
  return "C";
}

/**
 * The grade recorded on a level's save state: null until the
 * challenge is passed, thereafter derived from `bestScore01` — so a
 * replay that raises `bestScore01` raises this grade automatically.
 * `thresholds` are the challenge's content-supplied cutoffs when the
 * caller has them; the default ladder applies otherwise.
 *
 * S is the one grade the score cannot earn alone: if any attempt on
 * this level banked false selections (`extrasBanked`), a
 * score-derived S is read as A — the boss mastery note's rule
 * ("S = all 5 with no false selections banked across attempts"),
 * computable from the save now that the engine banks extras per
 * attempt and records the boss's real passing score (R2 Finding 1).
 */
export function gradeForLevel(
  p: ProgressV1,
  levelId: LevelId,
  thresholds: GradeThresholds = DEFAULT_GRADE_THRESHOLDS,
): MasteryGrade | null {
  const state = getLevelState(p, levelId);
  if (!state.challengePassed) return null;
  const grade = masteryGrade(state.bestScore01, thresholds);
  if (grade === "S" && state.extrasBanked) return "A";
  return grade;
}

/** True when `next` is a strictly higher grade than `previous`. */
export function gradeImproves(
  previous: MasteryGrade | null,
  next: MasteryGrade | null,
): boolean {
  if (next === null) return false;
  if (previous === null) return true;
  return GRADE_ORDER.indexOf(next) > GRADE_ORDER.indexOf(previous);
}
