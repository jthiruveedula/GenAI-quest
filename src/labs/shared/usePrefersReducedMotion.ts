/**
 * usePrefersReducedMotion — true when the learner asked for reduced
 * motion at the OS level (`prefers-reduced-motion: reduce`). Labs use
 * this to swap animation for instant state changes (design-system:
 * every animation has a reduced-motion equivalent). The in-app setting
 * (storage `settings.reducedMotion`, owned by the shell) can only make
 * this stricter; labs read the merged value via
 * `useMergedReducedMotion` (same folder), which layers the shell's
 * ProgressContext over this hook — this hook is the standalone
 * OS-level baseline and the fallback outside the shell.
 */

import { useSyncExternalStore } from "react";
import { getOsReducedMotion, subscribeOsReducedMotion } from "../motion";

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, () => false);
}
