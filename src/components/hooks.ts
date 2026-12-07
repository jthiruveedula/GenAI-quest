import { useEffect, useState } from "react";

/**
 * Motion preference (motion-design §2, reduced-motion system part 3).
 * The single hook JS-driven extras consult: View Transitions, WAAPI
 * tweens, confetti, autoplay — all skip when this returns true.
 *
 * Effective value = in-app setting when set (progress.settings via the
 * shell, which mirrors it onto <html data-motion>), otherwise the OS
 * `prefers-reduced-motion`. This hook reads the OS signal live; the
 * shell combines it with the stored setting in ProgressProvider.
 */
export function useOsReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/** Live OS colour-scheme signal, for resolving theme setting "system". */
export function useOsDarkScheme(): boolean {
  const [dark, setDark] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return dark;
}
