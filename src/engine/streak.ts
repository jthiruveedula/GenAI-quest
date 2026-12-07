/**
 * Streak engine — GenAI Quest M1-T3. Architecture §7.3.
 *
 * Forgiving by design (R2): a streak day is a local calendar day with
 * ≥1 lab or challenge attempt. A missed single day auto-consumes a
 * banked freeze (earned only by passing bosses, max 2 banked, never
 * sold) and the streak survives. A longer gap — or a missed day with
 * no freeze banked — resets `current` on the next activity day, which
 * itself counts as day 1 of the new streak. Resets never touch XP,
 * badges or unlocks.
 *
 * Pure: all dates arrive as local `YYYY-MM-DD` strings; day arithmetic
 * is done in UTC on the parsed date parts so DST can never shift a day.
 */

import type { ProgressV1, StreakState } from "../storage/progress";

export type ActivityKind = "lab-attempt" | "challenge-attempt" | "other";

/** Kinds that count toward a streak day (§7.3 — not logins, not page views). */
export function isStreakActivity(kind: ActivityKind): boolean {
  return kind === "lab-attempt" || kind === "challenge-attempt";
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

  if (gap === 2 && streak.freezesBanked > 0) {
    // Exactly one missed day, covered by a banked freeze (§7.3).
    const missed = addDays(last, 1) ?? "";
    const current = streak.current + 1;
    return {
      ...streak,
      lastActivityDate: today,
      current,
      longest: Math.max(streak.longest, current),
      freezesBanked: streak.freezesBanked - 1,
      freezesUsed: [...streak.freezesUsed, missed],
    };
  }

  // Gap too long for one freeze, or no freeze banked: the streak resets
  // and today starts a new one at 1. `longest` is preserved.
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
