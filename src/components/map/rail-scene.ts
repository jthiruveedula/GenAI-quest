import { TRACE } from "../../labs/motion";
import type { SceneApi } from "./useChartScene";

/**
 * Scroll scene shared by the home route and the world route: each rail
 * segment is ink that is laid down as its stop scrolls into view — the
 * learner's travelled distance, drawn once (never scrubbed back), longer
 * legs taking longer. The current stop's lamp pulses once on arrival.
 * Segments carry their END value in `data-fill`; the markup renders them
 * at that value, and this scene (desktop + motion only) draws them in.
 */
export function railScene(
  { gsap, ScrollTrigger, ease, lampSeconds }: SceneApi,
  root: HTMLElement,
): void {
  const q = gsap.utils.selector(root);
  const leg = TRACE.sceneDurationMs / 1000;
  q<HTMLElement>(".gq-stop").forEach((stop) => {
    const fill = stop.querySelector<HTMLElement>(".gq-stop__fill");
    const pulse = stop.querySelector(".gq-stop__marker > span[aria-hidden]");
    const to = Number(fill?.dataset.fill ?? 0);
    if (!(fill && to > 0) && !pulse) return;
    ScrollTrigger.create({
      trigger: stop,
      start: "top 80%",
      once: true,
      onEnter: () => {
        if (fill && to > 0) {
          gsap.to(fill, { scaleY: to, duration: Math.max(leg * to, TRACE.durationMs / 1000), ease: ease.trace });
        }
        if (pulse) {
          gsap.fromTo(
            pulse,
            { scale: 1, opacity: 0.8 },
            { scale: 1.9, opacity: 0, duration: lampSeconds, ease: ease.lamp },
          );
        }
      },
    });
  });
}
