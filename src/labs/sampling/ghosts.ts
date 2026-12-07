/**
 * Sampling ghosts — the view-layer maths behind M1-18's ghost markers
 * (Creative Panel R2, Game Designer Finding 8). Pure functions over the
 * draw history the sampling lab already keeps: no new state, no RNG, no
 * effect on grading or pass conditions. Kept in its own module so the
 * lab component file exports components only.
 */

import type { DrawResult } from "./samplingMath";

/** Ghost window (M1-18): at most this many past draws render as ticks. */
export const GHOST_CAP = 20;
/** Ghost strength: the newest ghost renders at exactly this opacity. */
export const GHOST_OPACITY = 0.3;

/**
 * Ghost ticks for one token's bar, derived from the draw history.
 * The window is the last GHOST_CAP draws; a ghost's opacity fades with
 * age, the newest sitting at full ghost strength (GHOST_OPACITY).
 * `slot` is the ghost's order among this token's own ghosts, used to
 * lay the ticks along the bar; `key` is the draw's index in the full
 * history (stable across renders).
 */
export function ghostTicksFor(
  draws: DrawResult[],
  tokenIndex: number,
): Array<{ key: number; opacity: number; slot: number }> {
  const windowStart = Math.max(0, draws.length - GHOST_CAP);
  const ticks: Array<{ key: number; opacity: number; slot: number }> = [];
  let slot = 0;
  for (let i = windowStart; i < draws.length; i++) {
    if (draws[i].index !== tokenIndex) continue;
    // Recency within the visible window: 0 = oldest visible, 1 = newest.
    const recency = draws.length <= 1 ? 1 : (i - windowStart) / (draws.length - 1 - windowStart || 1);
    ticks.push({
      key: i,
      opacity: GHOST_OPACITY * (0.35 + 0.65 * recency),
      slot: slot++,
    });
  }
  return ticks;
}
