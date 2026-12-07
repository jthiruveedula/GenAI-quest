/**
 * Leitner review system — GenAI Quest, architecture §7.8, pulled
 * forward into M1 by Creative Panel item M1-6 (Retrieval Openers).
 *
 * Each published level's `concepts[]` tags enter the box system when
 * the level is first passed: box 1, due the next day. A 60-second
 * opener (in-flow, from M1) or a /review micro-challenge (M2 catch-up
 * view over the same boxes) tests a due concept:
 * - correct → the box promotes and the concept is next due after the
 *   new box's interval; the learner earns the 5 XP review bonus, once
 *   per concept per day (§7.8).
 * - wrong → the box demotes one step (never below 1) and the concept
 *   is due again tomorrow. No XP penalty, and an opener failure NEVER
 *   gates the level it opened — openers are retrieval practice, not
 *   locks (M1-6 acceptance).
 *
 * Intervals (§7.8 names the +1d → +7d → +30d progression): the ladder
 * below is the days until a concept becomes due again after a correct
 * review lands it IN that box — 1, 3, 7, 14, 30, keeping §7.8's three
 * anchors (box 1 = 1d, box 3 = 7d, box 5 = 30d) and interpolating the
 * two unnamed boxes monotonically.
 *
 * Pure, like the rest of the engine: dates arrive as local YYYY-MM-DD
 * strings and day arithmetic reuses streak.ts's UTC-safe helpers.
 * Review outcomes never affect unlocks (§7.8).
 */

import type { ConceptTag, LeitnerEntry, ProgressV1 } from "../storage/progress";
import { addDays, dayDiff } from "./streak";
import { REVIEW_BONUS_XP, awardReviewBonus } from "./xp";

export type LeitnerBox = LeitnerEntry["box"];

/** Days until due again after a correct review lands a concept in this box. */
export const LEITNER_INTERVAL_DAYS: Readonly<Record<LeitnerBox, number>> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

/** Interval for a concept entering the system (box 1 on first pass, §7.8). */
export const LEITNER_ENTRY_INTERVAL_DAYS = 1;

function entryFor(p: ProgressV1, tag: ConceptTag): LeitnerEntry | undefined {
  return p.leitner[tag];
}

function withEntry(p: ProgressV1, tag: ConceptTag, entry: LeitnerEntry): ProgressV1 {
  return { ...p, leitner: { ...p.leitner, [tag]: entry } };
}

/**
 * Bring a level's concept tags into the system (call on first pass).
 * New tags enter at box 1, due tomorrow. Tags already tracked keep
 * their state — re-passing a level never resets a box. Returns the
 * input unchanged when every tag is already tracked.
 */
export function seedLeitnerConcepts(
  p: ProgressV1,
  conceptTags: readonly ConceptTag[],
  today: string,
): ProgressV1 {
  const dueOn = addDays(today, LEITNER_ENTRY_INTERVAL_DAYS);
  if (dueOn === null) return p;
  let next = p;
  for (const tag of conceptTags) {
    if (entryFor(next, tag) !== undefined) continue;
    next = withEntry(next, tag, { box: 1, dueOn, lastReviewedOn: null, lastBonusOn: null });
  }
  return next;
}

/** True when the concept is tracked and due on or before `today`. */
export function isConceptDue(entry: LeitnerEntry, today: string): boolean {
  const diff = dayDiff(entry.dueOn, today);
  return diff !== null && diff >= 0;
}

/**
 * Concepts due on or before `today`, most-overdue first, ties broken
 * by tag so the order is deterministic across sessions and devices.
 */
export function dueConcepts(p: ProgressV1, today: string): ConceptTag[] {
  return Object.entries(p.leitner)
    .filter(([, entry]) => isConceptDue(entry, today))
    .sort(([tagA, a], [tagB, b]) => {
      const byDue = a.dueOn.localeCompare(b.dueOn);
      return byDue !== 0 ? byDue : tagA.localeCompare(tagB);
    })
    .map(([tag]) => tag);
}

export interface OpenerOutcome {
  progress: ProgressV1;
  /** XP actually awarded (REVIEW_BONUS_XP or 0). */
  xpAwarded: number;
  /** True when the daily per-concept bonus was paid by this outcome. */
  bonusAwarded: boolean;
  /** Box after the outcome, or null when the concept is untracked. */
  box: LeitnerBox | null;
}

/**
 * Record one opener/review outcome for a concept.
 *
 * Correct: promote (cap box 5), next due = today + the NEW box's
 * interval, and pay the review bonus unless it was already paid for
 * this concept today. Wrong: demote one box (floor 1), due tomorrow,
 * no bonus, no other penalty. An untracked concept is a no-op — the
 * opener layer should seed on level pass, and a stray outcome must
 * never invent state or XP.
 */
export function recordOpenerOutcome(
  p: ProgressV1,
  tag: ConceptTag,
  correct: boolean,
  today: string,
): OpenerOutcome {
  const entry = entryFor(p, tag);
  if (entry === undefined) {
    return { progress: p, xpAwarded: 0, bonusAwarded: false, box: null };
  }

  if (!correct) {
    const box = Math.max(1, entry.box - 1) as LeitnerBox;
    const dueOn = addDays(today, LEITNER_INTERVAL_DAYS[1]) ?? entry.dueOn;
    const next = withEntry(p, tag, { ...entry, box, dueOn, lastReviewedOn: today });
    return { progress: next, xpAwarded: 0, bonusAwarded: false, box };
  }

  const box = Math.min(5, entry.box + 1) as LeitnerBox;
  const dueOn = addDays(today, LEITNER_INTERVAL_DAYS[box]) ?? entry.dueOn;
  const bonusDue = entry.lastBonusOn !== today;
  const updated: LeitnerEntry = {
    ...entry,
    box,
    dueOn,
    lastReviewedOn: today,
    lastBonusOn: bonusDue ? today : entry.lastBonusOn,
  };
  let next = withEntry(p, tag, updated);
  if (bonusDue) next = awardReviewBonus(next);
  return {
    progress: next,
    xpAwarded: bonusDue ? REVIEW_BONUS_XP : 0,
    bonusAwarded: bonusDue,
    box,
  };
}
