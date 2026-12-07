/**
 * Streak engine — GenAI Quest M1-T3. Architecture §7.3.
 *
 * Forgiving by design (R2): a streak day is a local calendar day with
 * ≥1 lab or challenge attempt — or a Leitner review/opener outcome
 * (panel R2 Finding 9: a review-only day is exactly the behaviour the
 * Leitner loop exists to produce, so it stamps the expedition log
 * like any other work day). Banked freezes (earned only by passing
 * bosses, max 2 banked, never sold) auto-cover missed days: a gap of
 * `g` days needs `g − 1` freezes, one per missed day, and the streak
 * survives iff the bank covers them all (panel R2 Finding 4 — the
 * pre-R2 rule covered only a single missed day, so the common
 * two-day absence reset the streak despite a full bank). A gap the
 * bank cannot fully cover — or any missed day with no freeze banked —
 * resets `current` on the next activity day, which itself counts as
 * day 1 of the new streak; freezes are only ever SPENT on days they
 * actually cover, so a failed cover leaves the bank untouched.
 * Resets never touch XP, badges or unlocks.
 *
 * Pure: all dates arrive as local `YYYY-MM-DD` strings; day arithmetic
 * is done in UTC on the parsed date parts so DST can never shift a day.
 */

import type { ProgressV1, StreakState } from "../storage/progress";

export type ActivityKind = "lab-attempt" | "challenge-attempt" | "review" | "other";

/**
 * Kinds that count toward a streak day (§7.3 — not logins, not page
 * views). "review" is a completed Leitner opener/review outcome
 * (panel R2 Finding 9); leitner.ts records it on every tracked
 * outcome, and storage.recordActivity accepts it directly for the
 * M2 /review surface.
 */
export function isStreakActivity(kind: ActivityKind): boolean {
  return kind === "lab-attempt" || kind === "challenge-attempt" || kind === "review";
}

const DAY_MS = 86_400_000;

function parseDay(day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatDay(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

/** Whole days from `from` to `to` (to − from); null if either is unparseable. */
export function dayDiff(from: string, to: string): number | null {
  const a = parseDay(from);
  const b = parseDay(to);
  if (a === null || b === null) return null;
  return Math.round((b - a) / DAY_MS);
}

export function addDays(day: string, n: number): string | null {
  const t = parseDay(day);
  if (t === null) return null;
  return formatDay(t + n * DAY_MS);
}

export const MAX_FREEZES_BANKED = 2;

/**
 * Apply one activity to a streak. Returns the (possibly unchanged)
 * streak state; never mutates the input.
 */
export function applyActivityToStreakState(streak: StreakState, today: string, kind: ActivityKind): StreakState {
  if (!isStreakActivity(kind)) return streak;
  if (parseDay(today) === null) return streak;

  const last = streak.lastActivityDate;
  if (last === today) return streak; // already counted today

  if (last === "" || parseDay(last) === null) {
    // First ever streak activity.
    const current = 1;
    return {
      ...streak,
      lastActivityDate: today,
      current,
      longest: Math.max(streak.longest, current),
    };
  }

  const gap = dayDiff(last, today);
  if (gap === null || gap <= 0) {
    // Clock moved backwards (or same day, handled above): never punish.
    return streak;
  }

  if (gap === 1) {
    const current = streak.current + 1;
    return {
      ...streak,
      lastActivityDate: today,
      current,
      longest: Math.max(streak.longest, current),
    };
  }

  // gap ≥ 2: `gap − 1` missed days sit between the last activity day
  // and today. Banked freezes cover them one-for-one (R2 Finding 4):
  // the streak survives iff the bank covers EVERY missed day. Each
  // covered day is appended to freezesUsed (one weather glyph per
  // covered day, M-06).
  const missedDays = gap - 1;
  if (streak.freezesBanked >= missedDays) {
    const covered: string[] = [];
    for (let i = 1; i <= missedDays; i += 1) {
      const day = addDays(last, i);
      if (day !== null) covered.push(day);
    }
    const current = streak.current + 1;
    return {
      ...streak,
      lastActivityDate: today,
      current,
      longest: Math.max(streak.longest, current),
      freezesBanked: streak.freezesBanked - missedDays,
      freezesUsed: [...streak.freezesUsed, ...covered],
    };
  }

  // The bank cannot cover the whole gap (or is empty): the streak
  // resets and today starts a new one at 1. No freeze is spent on a
  // cover that failed. `longest` is preserved.
  return {
    ...streak,
    lastActivityDate: today,
    current: 1,
    longest: Math.max(streak.longest, 1),
  };
}

/** Progress-level wrapper used by storage.recordActivity and the engine. */
export function applyActivityToStreak(p: ProgressV1, today: string, kind: ActivityKind): ProgressV1 {
  const streak = applyActivityToStreakState(p.streak, today, kind);
  return streak === p.streak ? p : { ...p, streak };
}

/** +1 freeze on a boss pass, capped at MAX_FREEZES_BANKED (§7.3). */
export function earnFreeze(streak: StreakState): StreakState {
  if (streak.freezesBanked >= MAX_FREEZES_BANKED) return streak;
  return { ...streak, freezesBanked: streak.freezesBanked + 1 };
}
