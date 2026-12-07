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

import { useEffect, useState } from "react";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}
