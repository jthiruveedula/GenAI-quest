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

import type { LevelId, LevelState, ProgressV1, WorldId } from "../storage/progress";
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
      attempts: 0,
      completedAt: null,
      contentVersion: 0,
    }
  );
}

function withLevel(p: ProgressV1, levelId: LevelId, state: LevelState): ProgressV1 {
  return { ...p, levels: { ...p.levels, [levelId]: state } };
}

function award(p: ProgressV1, amount: number): ProgressV1 {
  if (amount <= 0) return p;
  return { ...p, xp: p.xp + amount, lifetimeXp: p.lifetimeXp + amount };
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

/** Record a challenge attempt (attempts drive streaks + Budget Hawk). */
export function recordChallengeAttempt(p: ProgressV1, levelId: LevelId): ProgressV1 {
  const state = getLevelState(p, levelId);
  return withLevel(p, levelId, {
    ...state,
    attempts: state.attempts + 1,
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

/**
 * Mark a world's boss passed: +200 XP once per world, +1 banked
 * freeze (max 2, §7.3), world added to `bossesPassed` (the unlock
 * source of truth, §7.2). When the boss exists as a level, pass its
 * level id so its state is marked completed too.
 */
export function passBoss(
  p: ProgressV1,
  worldId: WorldId,
  opts: { bossLevelId?: LevelId; contentVersion?: number; nowIso: string },
): BossPass {
  const already = p.bossesPassed.includes(worldId);
  let next = p;
  if (opts.bossLevelId !== undefined) {
    const state = getLevelState(next, opts.bossLevelId);
    if (!state.challengePassed) {
      next = withLevel(next, opts.bossLevelId, {
        ...state,
        labCompleted: true,
        challengePassed: true,
        status: "completed",
        bestScore01: Math.max(state.bestScore01, 1),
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
