/**
 * XP + level/boss completion engine — GenAI Quest M1-T3.
 * Architecture §7.1, §7.2, §6.4.
 *
 * Anti-farming (binding): lab XP (20) and challenge XP (`passXp`) are
 * awarded ONCE per level, ever; boss XP (200) once per world. §7.1's
 * table says lab XP is "once per level per contentVersion", but §6.4
 * explicitly rules that replaying a level after a content edit earns
 * NO additional XP (and cites §7.1's anti-farming rule) — the
 * conservative reading is implemented here and flagged in the report.
 * Replays still update `bestScore01`.
 *
 * Spending deducts from spendable `xp` only; `lifetimeXp` never
 * decreases, so a hint purchase can never demote a rank or re-lock a
 * world (§7.1).
 *
 * All functions are pure: inputs are never mutated.
 */

import { MAX_XP, isSlugKey } from "../storage/progress";
import type { LevelId, LevelState, ProgressV1, WorldId } from "../storage/progress";
import type { GradeResult } from "../graders/types";
import { earnFreeze } from "./streak";

export const LAB_XP = 20;
export const BOSS_XP = 200;
/** Leitner review/opener bonus (§7.8): once per concept per day. */
export const REVIEW_BONUS_XP = 5;

/**
 * Award the review bonus. Eligibility (correct answer, not already
 * paid for this concept today) is the caller's decision — leitner.ts
 * owns it; this function only moves the numbers, through the same
 * spendable+lifetime pair as every other award.
 */
export function awardReviewBonus(p: ProgressV1): ProgressV1 {
  return award(p, REVIEW_BONUS_XP);
}

export function levelXpReward(passXp: number): number {
  return LAB_XP + passXp;
}

export function getLevelState(p: ProgressV1, levelId: LevelId): LevelState {
  return (
    p.levels[levelId] ?? {
      status: "locked",
      labCompleted: false,
      challengePassed: false,
      bestScore01: 0,
      extrasBanked: false,
      attempts: 0,
      completedAt: null,
      contentVersion: 0,
      prediction: null,
    }
  );
}

/**
 * Record the learner's committed Predict-Then-Play call (v1.0.1).
 * The gate's verdicts were originally session-only, so a charted
 * level reopened with the prediction uncommitted and the lab
 * re-locked — a silent reset (live-validation defect 4). The record
 * is the calibration artefact the gate's copy promises; it pays no
 * XP, changes no pass condition, and a deliberate re-predict simply
 * overwrites it (the latest committed call is the record).
 */
export function recordPrediction(
  p: ProgressV1,
  levelId: LevelId,
  answer: number,
  passed: boolean,
): ProgressV1 {
  if (!Number.isFinite(answer)) return p;
  const state = getLevelState(p, levelId);
  return withLevel(p, levelId, { ...state, prediction: { answer, passed } });
}

function withLevel(p: ProgressV1, levelId: LevelId, state: LevelState): ProgressV1 {
  // Same slug allowlist the save loader applies to keys.
  if (!isSlugKey(levelId)) return p;
  return { ...p, levels: { ...p.levels, [levelId]: state } };
}

function award(p: ProgressV1, amount: number): ProgressV1 {
  if (!Number.isFinite(amount) || amount <= 0) return p;
  // Clamp at the storage domain ceiling (MAX_XP): an award can never
  // push a total to Infinity, which JSON.stringify would serialise as
  // null and corrupt the save on next load (security L-03).
  return {
    ...p,
    xp: Math.min(MAX_XP, p.xp + amount),
    lifetimeXp: Math.min(MAX_XP, p.lifetimeXp + amount),
  };
}

export interface LabCompletion {
  progress: ProgressV1;
  xpAwarded: number;
}

/** Mark a level's lab complete. XP only on the first completion, ever. */
export function completeLab(
  p: ProgressV1,
  levelId: LevelId,
  contentVersion: number,
): LabCompletion {
  const state = getLevelState(p, levelId);
  if (state.labCompleted) return { progress: p, xpAwarded: 0 };
  const next: LevelState = {
    ...state,
    labCompleted: true,
    contentVersion,
    status: state.challengePassed ? "completed" : "in-progress",
  };
  return { progress: award(withLevel(p, levelId, next), LAB_XP), xpAwarded: LAB_XP };
}

/**
 * Did this graded submission contain false selections? Reads the
 * set-match grader's `extras` check: the check fails exactly when
 * extras were submitted while not allowed, and its `actual` lists
 * them either way — so a non-empty `actual` (or a failed check) means
 * the attempt banked false selections. Graders without an extras
 * check (every other kind) can never bank extras.
 */
export function gradeHasExtras(result: GradeResult): boolean {
  const check = result.checks.find((c) => c.id === "extras");
  if (check === undefined) return false;
  if (!check.pass) return true;
  return Array.isArray(check.actual) && check.actual.length > 0;
}

/**
 * Record a challenge attempt (attempts drive streaks + Budget Hawk).
 * When the attempt's grade result is supplied, false selections in it
 * are banked onto the level state (sticky — panel R2 Finding 1: the
 * boss S grade reads extras banked across ALL attempts, failed ones
 * included, so banking happens here and not only on a pass).
 */
export function recordChallengeAttempt(
  p: ProgressV1,
  levelId: LevelId,
  gradeResult?: GradeResult,
): ProgressV1 {
  const state = getLevelState(p, levelId);
  return withLevel(p, levelId, {
    ...state,
    attempts: state.attempts + 1,
    extrasBanked: state.extrasBanked || (gradeResult !== undefined && gradeHasExtras(gradeResult)),
    status: state.status === "completed" ? "completed" : "in-progress",
  });
}

export interface ChallengePass {
  progress: ProgressV1;
  xpAwarded: number;
}

/**
 * Mark a level's challenge passed. `passXp` comes from the level's
 * content (`challenge.passXp`, 40–60 per §7.1). First pass only earns;
 * replays update `bestScore01` and keep the original `completedAt` and
 * `contentVersion` (the version the pass was earned against, §6.4).
 */
export function passChallenge(
  p: ProgressV1,
  levelId: LevelId,
  passXp: number,
  score01: number,
  contentVersion: number,
  nowIso: string,
): ChallengePass {
  const state = getLevelState(p, levelId);
  const clamped = Math.min(1, Math.max(0, score01));
  if (state.challengePassed) {
    if (clamped <= state.bestScore01) return { progress: p, xpAwarded: 0 };
    return {
      progress: withLevel(p, levelId, { ...state, bestScore01: clamped }),
      xpAwarded: 0,
    };
  }
  const next: LevelState = {
    ...state,
    challengePassed: true,
    status: "completed",
    bestScore01: clamped,
    completedAt: nowIso,
    contentVersion,
  };
  return { progress: award(withLevel(p, levelId, next), passXp), xpAwarded: passXp };
}

export interface BossPass {
  progress: ProgressV1;
  xpAwarded: number;
  /** True when this pass banked a streak freeze (not awarded at the cap). */
  freezeBanked: boolean;
}

export interface PassBossOptions {
  bossLevelId?: LevelId;
  contentVersion?: number;
  nowIso: string;
  /**
   * The passing attempt's REAL grader score01 (panel R2 Finding 1).
   * Recorded on the boss level state with the usual best-score rule
   * (max-kept, replays can raise it). The engine NEVER invents a
   * score: when a caller has no graded attempt to report (legacy /
   * ungraded pass paths) the previous best is kept untouched — the
   * pre-R2 behaviour of force-stamping 1 minted A grades the learner
   * never earned and is gone.
   */
  score01?: number;
  /**
   * True when the passing attempt's own submission contained false
   * selections (derive it with `gradeHasExtras`). Banked onto the
   * level state, sticky like every extras banking.
   */
  extrasBanked?: boolean;
}

/**
 * Mark a world's boss passed: +200 XP once per world, +1 banked
 * freeze (max 2, §7.3), world added to `bossesPassed` (the unlock
 * source of truth, §7.2). When the boss exists as a level, pass its
 * level id so its state is marked completed too — with the passing
 * attempt's real score and extras, so the Mastery Grade (grades.ts)
 * is computable from the save alone.
 */
export function passBoss(p: ProgressV1, worldId: WorldId, opts: PassBossOptions): BossPass {
  const already = p.bossesPassed.includes(worldId);
  let next = p;
  if (opts.bossLevelId !== undefined) {
    const state = getLevelState(next, opts.bossLevelId);
    const score =
      opts.score01 === undefined ? undefined : Math.min(1, Math.max(0, opts.score01));
    const bestScore01 =
      score === undefined ? state.bestScore01 : Math.max(state.bestScore01, score);
    const extrasBanked = state.extrasBanked || opts.extrasBanked === true;
    if (
      !state.challengePassed ||
      bestScore01 !== state.bestScore01 ||
      extrasBanked !== state.extrasBanked
    ) {
      next = withLevel(next, opts.bossLevelId, {
        ...state,
        labCompleted: true,
        challengePassed: true,
        status: "completed",
        bestScore01,
        extrasBanked,
        completedAt: state.completedAt ?? opts.nowIso,
        contentVersion: opts.contentVersion ?? state.contentVersion,
      });
    }
  }
  if (already) return { progress: next, xpAwarded: 0, freezeBanked: false };

  const streakBefore = next.streak;
  const withFreeze = { ...next, streak: earnFreeze(streakBefore) };
  const progressed: ProgressV1 = {
    ...withFreeze,
    bossesPassed: [...next.bossesPassed, worldId],
  };
  return {
    progress: award(progressed, BOSS_XP),
    xpAwarded: BOSS_XP,
    freezeBanked: withFreeze.streak.freezesBanked > streakBefore.freezesBanked,
  };
}
