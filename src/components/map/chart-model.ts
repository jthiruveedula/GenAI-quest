/** Shared map state: stop status and how much of a world is charted. */

export type StopState = "charted" | "current" | "open" | "locked";

/** Share of the leg towards a locked next waypoint a fully surveyed world may cover. */
export const LEG_CAP = 0.85;

/** Share of a world's waypoints charted, 0..1 (0 when it has none). */
export function chartedShare(charted: number, total: number): number {
  return total > 0 ? Math.max(0, Math.min(1, charted / total)) : 0;
}
