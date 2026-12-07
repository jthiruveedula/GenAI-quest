/**
 * Which service-worker / connectivity toast shows, if any (v1.0.1
 * defect 5). Pure decision logic, split from the component so the
 * rule is testable without the PWA virtual module.
 *
 * The defect: on first load, WHILE ONLINE, the offlineReady toast
 * ("The Atlas is downloaded — visited territory now works offline")
 * read as a false "you're offline" claim. The rule now:
 *   - the OFFLINE notice appears only when the browser is actually
 *     offline (initial state or a real online→offline transition),
 *     and outranks every other toast while it lasts;
 *   - the offlineReady announcement is suppressed while offline —
 *     announced only in its truthful context, while online;
 *   - the update prompt is connectivity-independent but yields to
 *     the offline notice.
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
  if (!input.online) {
    return input.offlineDismissed ? null : "offline";
  }
  if (input.needRefresh) return "refresh";
  if (input.offlineReady) return "ready";
  return null;
}

/** The offline notice copy — shown only while actually offline. */
export const OFFLINE_NOTICE =
  "You're offline — progress is saved in this browser, and territory you've already visited keeps working.";
