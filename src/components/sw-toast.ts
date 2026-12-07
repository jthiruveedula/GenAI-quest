/**
 * Which service-worker / connectivity toast shows, if any (v1.0.1
 * defect 5). Pure decision logic, split from the component so the
 * rule is testable without the PWA virtual module.
 *
 * The defect: on first load, WHILE ONLINE, the offlineReady toast
 * ("The Atlas is downloaded — visited territory now works offline")
 * read as a false "you're offline" claim. The rule now:
 *   - the OFFLINE notice appears only when the browser is actually
 *     offline (initial state or a real online→offline transition);
 *   - the offlineReady announcement is suppressed while offline —
 *     announced only in its truthful context, while online;
 *   - the UPDATE prompt outranks both (v1.2.1): on the 2026-12-07
 *     stale-build crash, the waiting update — the one action that
 *     heals a stale shell — sat behind the downloaded announcement
 *     while the old build dead-ended. A pending update is therefore
 *     surfaced first, whatever the connectivity: restarting onto the
 *     waiting service worker works offline too (its build is already
 *     precached), and "Later" remains one tap away.
 */
export type SwToastKind = "offline" | "refresh" | "ready";

export interface SwToastInput {
  needRefresh: boolean;
  offlineReady: boolean;
  online: boolean;
  /** The learner dismissed the offline notice for this offline episode. */
  offlineDismissed: boolean;
}

export function swToastKind(input: SwToastInput): SwToastKind | null {
  // A waiting update surfaces first (v1.2.1) — it is the recovery
  // path for a stale build, so it never queues behind the offline
  // notice or the downloaded announcement.
  if (input.needRefresh) return "refresh";
  if (!input.online) {
    return input.offlineDismissed ? null : "offline";
  }
  if (input.offlineReady) return "ready";
  return null;
}

/** The offline notice copy — shown only while actually offline. */
export const OFFLINE_NOTICE =
  "You're offline — progress is saved in this browser, and territory you've already visited keeps working.";
