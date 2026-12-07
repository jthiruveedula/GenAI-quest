/**
 * Lab-state emission guard — the pure core of the player↔lab seam
 * (P0 fix for the Playwright M1-T11 finding: "Maximum update depth
 * exceeded" (React #185) when navigating into a level page).
 *
 * The loop, before this fix: a lab emitted its state from an effect
 * whose deps included the consumer's `onStateChange` callback; the
 * player rebuilt that callback on every render and stored each
 * emission with an unconditional setState. Every emission was a
 * freshly-built object, so every emission re-rendered the player,
 * which rebuilt the callback, which re-fired the lab's effect, which
 * emitted again — an unbounded render loop that froze the route.
 *
 * The seam now has a guard on BOTH sides, and this module is the
 * shared mechanism:
 * - Lab side (`createLabEmitGate`, wrapped by `useLabEmit`): an
 *   emission whose serialisation matches the previous emission is
 *   dropped — re-renders with unchanged state emit nothing.
 * - Player side (`labStatesEqual`): the stored state is only replaced
 *   when the incoming state is not deep-equal to the stored one, so
 *   even an unguarded emitter cannot force a re-render with a
 *   fresh-but-identical object.
 *
 * Lab states are small plain-JSON artefacts (see LabProps), so a
 * JSON serialisation is a sound, cheap equality witness. Key order
 * is stable because each lab builds its state object the same way
 * on every emission.
 */

/** Stable serialisation of a lab state; "" when it cannot serialise. */
export function serialiseLabState(state: unknown): string {
  try {
    return JSON.stringify(state) ?? "";
  } catch {
    return "";
  }
}

/**
 * Deep equality for lab states via serialisation. Identical
 * references are equal; `undefined` (no emission yet) only equals
 * itself; unserialisable values are only equal by reference.
 */
export function labStatesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === undefined || b === undefined) return false;
  const sa = serialiseLabState(a);
  if (sa === "") return false;
  return sa === serialiseLabState(b);
}

/**
 * Wrap a delivery callback so consecutive emissions with identical
 * serialisations are delivered exactly once. A state that changes
 * and later changes back IS delivered again — dedupe is over
 * consecutive emissions only, never a cache of everything seen.
 */
export function createLabEmitGate(
  deliver: (state: unknown) => void,
): (state: unknown) => void {
  let lastSerialised: string | null = null;
  return (state: unknown) => {
    const serialised = serialiseLabState(state);
    if (serialised !== "" && serialised === lastSerialised) return;
    if (serialised !== "") lastSerialised = serialised;
    deliver(state);
  };
}
