import { useEffect, useRef, useState, type RefObject } from "react";
import { getOsReducedMotion } from "../../labs/motion";

/**
 * The only place the map imports GSAP. Loaded lazily inside the effect so
 * gsap + ScrollTrigger stay out of the entry chunk and out of every
 * reduced-motion / mobile session entirely.
 *
 * Contract: the markup is always rendered in its fully informative END
 * state. `armed` is true only when a scene will actually run (motion
 * allowed AND a desktop-width viewport); armed markup starts from its
 * "undrawn" style and the scene draws it in. If the chunk fails to load,
 * `armed` flips back to false and the static end state shows. Mobile
 * (<768px) gets the static drawn route: no timeline, no ScrollTrigger.
 */

export const SCENE_DESKTOP_QUERY = "(min-width: 768px)";

export function sceneMotionAllowed(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (getOsReducedMotion()) return false;
  if (document.documentElement.dataset.motion === "reduced") return false;
  return typeof window.matchMedia === "function" && window.matchMedia(SCENE_DESKTOP_QUERY).matches;
}

type GsapModule = typeof import("gsap");
type ScrollTriggerModule = typeof import("gsap/ScrollTrigger");

export interface SceneApi {
  readonly gsap: GsapModule["gsap"];
  readonly ScrollTrigger: ScrollTriggerModule["ScrollTrigger"];
  /** Token easings (`--ease-route`, `--ease-ink`, `--ease-lamp`) as GSAP eases. */
  readonly ease: { readonly trace: string; readonly settle: string; readonly lamp: string };
  /** `--dur-lamp` in seconds, read from the token. */
  readonly lampSeconds: number;
}

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function bezierArgs(css: string): string {
  const m = /cubic-bezier\(([^)]+)\)/.exec(css);
  return (m ? m[1] : "0.22, 1, 0.36, 1").replace(/\s+/g, "");
}

export function useChartScene(
  scope: RefObject<HTMLElement | null>,
  setup: (api: SceneApi, root: HTMLElement) => void,
  enabled = true,
): boolean {
  const [armed, setArmed] = useState(() => enabled && sceneMotionAllowed());
  const setupRef = useRef(setup);
  setupRef.current = setup;

  useEffect(() => {
    const root = scope.current;
    if (!armed || !root) return;
    let cancelled = false;
    let revert: (() => void) | undefined;
    void Promise.all([
      import("gsap"),
      import("gsap/ScrollTrigger"),
      import("gsap/CustomEase"),
    ])
      .then(([g, st, ce]) => {
        if (cancelled) return;
        const gsap = g.gsap;
        gsap.registerPlugin(st.ScrollTrigger, ce.CustomEase);
        const ease = {
          trace: (ce.CustomEase.create("gqTrace", bezierArgs(cssVar("--ease-route", ""))), "gqTrace")[1],
          settle: (ce.CustomEase.create("gqSettle", bezierArgs(cssVar("--ease-ink", ""))), "gqSettle")[1],
          lamp: (ce.CustomEase.create("gqLamp", bezierArgs(cssVar("--ease-lamp", ""))), "gqLamp")[1],
        };
        const lampMs = parseFloat(cssVar("--dur-lamp", "900ms")) || 900;
        const ctx = gsap.context(() => {
          setupRef.current(
            { gsap, ScrollTrigger: st.ScrollTrigger, ease, lampSeconds: lampMs / 1000 },
            root,
          );
        }, root);
        revert = () => ctx.revert();
      })
      .catch(() => {
        if (!cancelled) setArmed(false);
      });
    return () => {
      cancelled = true;
      revert?.();
    };
  }, [armed, scope]);

  return armed;
}
