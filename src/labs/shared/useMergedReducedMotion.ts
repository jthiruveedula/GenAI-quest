/**
 * useMergedReducedMotion — the reduced-motion value labs must honour
 * (Accessibility review M-1 / WCAG 2.3.3, the app's own motion contract).
 *
 * The shell merges the learner's in-app Profile setting with the OS
 * signal into ONE value — `ProgressContextValue.reducedMotion`
 * (src/components/ProgressContext.tsx: in-app `settings.reducedMotion`
 * wins, else the OS `prefers-reduced-motion`). The CSS kill-switch and
 * MotionConfig already obey that merged value; labs must too, because
 * CSS cannot stop WAAPI animations (the sampling lab's Honest Draw
 * sweep calls `element.animate()` directly).
 *
 * The seam is the EXISTING shell context (src/components/progress-context)
 * read with `useContext` — no new global, and no throw when a lab is
 * mounted outside the provider (Level 0's standalone mount, unit
 * tests): there the OS-level hook is the fallback, exactly as the
 * review prescribes.
 */

import { useContext } from "react";
import { ProgressContext } from "../../components/progress-context";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * Pure merge rule, exported for tests: a shell-provided value (already
 * OS-merged by the provider) is authoritative when present; `null`
 * (no provider above the lab) falls back to the OS signal.
 */
export function resolveMergedReducedMotion(
  shellReduced: boolean | null,
  osReduced: boolean,
): boolean {
  return shellReduced ?? osReduced;
}

export function useMergedReducedMotion(): boolean {
  const osReduced = usePrefersReducedMotion();
  const shell = useContext(ProgressContext);
  return resolveMergedReducedMotion(shell ? shell.reducedMotion : null, osReduced);
}
