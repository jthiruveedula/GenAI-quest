/**
 * useLabEmit — the lab side of the guarded emission seam (P0 fix,
 * see emit-guard.ts for the full root-cause note).
 *
 * Returns a STABLE emit function for a lab's `onStateChange` prop:
 * - the latest consumer callback is held in a ref (updated after
 *   every render), so the emit identity never changes and can never
 *   retrigger an effect by itself — labs key their emit effects on
 *   their actual state inputs only;
 * - emissions pass through `createLabEmitGate`, so re-renders with
 *   unchanged state emit nothing, whoever the consumer is.
 */

import { useEffect, useMemo, useRef } from "react";
import { createLabEmitGate } from "./emit-guard";

export function useLabEmit(
  onStateChange?: (state: unknown) => void,
): (state: unknown) => void {
  const deliverRef = useRef(onStateChange);
  useEffect(() => {
    deliverRef.current = onStateChange;
  });
  return useMemo(
    () =>
      createLabEmitGate((state) => {
        deliverRef.current?.(state);
      }),
    [],
  );
}
