/**
 * Lab motion vocabulary — the ONLY legal motion values inside labs.
 *
 * Source of truth: Creative Panel Round 2, Sound & Motion Craft review
 * (docs/reviews/creative-panel/r2-sound-motion.md, Finding 1), adopted by
 * the orchestrator in docs/reviews/creative-panel/r2-synthesis.md as
 * verified bug #4 (the sampling lab's shipped `width`/`left` ease-out
 * animations violated panel ruling M1-18 — "ease-out is the slot-machine
 * lie"). Round 1 named this grammar in prose; this module makes it the
 * exhaustive set of values in code. Anything not in this table does not
 * ship in a lab.
 *
 * The five named patterns:
 *
 * | Name          | Value                                             | Used for |
 * |---------------|---------------------------------------------------|----------|
 * | Settle        | cubic-bezier(.22,.8,.24,1) (`--ease-ink`),        | state changes, bar morphs — as scaleX/scaleY TRANSFORMS, never layout properties |
 * |               | 200 ms (base) / 320 ms (draw)                     | |
 * | Trace         | cubic-bezier(.45,0,.15,1) (`--ease-route`),       | route ink, draws, underlines |
 * |               | 320 ms (draw) / 560 ms (scene)                    | |
 * | The Honest    | `linear`, 180 ms                                  | the sampling sweep — constant velocity, no ease, EVER: a decelerating sweep teaches that sampling is fate narrowing |
 * | Draw          |                                                   | |
 * | The Press     | Motion spring stiffness 380, damping 26, mass 0.9 | seals/stamps only (shell-owned; exported here so labs never invent their own spring) |
 * | The Hand      | no easing — 1:1 pointer tracking                  | Press Your Seal descent; the learner's finger IS the curve |
 *
 * Performance law (same ruling): animate `transform`/`opacity` only.
 * Animating `width`, `left`, `top` or any other layout property in a lab
 * is a bug, not a choice — it forces layout every frame on exactly the
 * low-end devices the motion budget exists to protect.
 *
 * Interaction latency contract (M1-18): a control's response to a pointer
 * or key event must land within one frame (≤16 ms). All values here are
 * declarative transition/animation parameters applied by the browser —
 * none of them may be produced by per-frame JS timers.
 *
 * Reduced motion: every pattern has a Still Ink form — no animation at
 * all; state swaps are instant (the shell's 120 ms opacity crossfade
 * carve-out is a shell concern, not a lab one). Labs check
 * `usePrefersReducedMotion()` and simply do not start the animation.
 */

/** Settle — state changes and bar morphs (transform only). Panel: `--ease-ink`, 200/320 ms. */
export const SETTLE = {
  /** Mirrors the `--ease-ink` token in src/styles/tokens.css. */
  easing: "cubic-bezier(0.22, 0.8, 0.24, 1)",
  /** `--dur-base` — ordinary state change. */
  durationMs: 200,
  /** `--dur-draw` — larger morphs (e.g. a distribution re-cut). */
  drawDurationMs: 320,
  /** Ready-made CSS `transition` value for a transform morph. */
  transition: "transform 200ms cubic-bezier(0.22, 0.8, 0.24, 1)",
  drawTransition: "transform 320ms cubic-bezier(0.22, 0.8, 0.24, 1)",
} as const;

/** Trace — route ink, draws, underlines. Panel: `--ease-route`, 320/560 ms. */
export const TRACE = {
  /** Mirrors the `--ease-route` token in src/styles/tokens.css. */
  easing: "cubic-bezier(0.45, 0, 0.15, 1)",
  /** `--dur-draw` — one ink stroke. */
  durationMs: 320,
  /** `--dur-scene` — a full scene's worth of ink. */
  sceneDurationMs: 560,
  transition: "transform 320ms cubic-bezier(0.45, 0, 0.15, 1)",
} as const;

/**
 * The Honest Draw — the sampling sweep. Panel ruling M1-18, verbatim in
 * effect: constant velocity, `linear`, 180 ms, on a transform. A sweep
 * that decelerates onto the winning token is a roulette wheel and teaches
 * a wrong model of sampling; this pattern exists so it can never return.
 */
export const HONEST_DRAW = {
  easing: "linear",
  durationMs: 180,
} as const;

/**
 * The Press — the one true spring (panel Finding 2): stiffness 380,
 * mass 0.9, damping on a per-world ladder. W3 is the reference (26);
 * W6's 37 is critical damping at these values (2√(380×0.9) ≈ 37), so the
 * final world's seal arrives and stops dead. Seals/stamps only — owned by
 * the shell, exported here so no lab ever hardcodes a spring.
 */
export const PRESS_SPRING = {
  stiffness: 380,
  mass: 0.9,
  /** Reference damping (Worlds 3–4). */
  damping: 26,
  /** Per-world damping ladder: W1 22 → W2 24 → W3/W4 26 → W5 30 → W6 37. */
  dampingByWorld: { 1: 22, 2: 24, 3: 26, 4: 26, 5: 30, 6: 37 } as Readonly<Record<number, number>>,
} as const;

/** The Press spring for a given world number (1–6); unknown worlds get the reference. */
export function pressSpringForWorld(world: number): { stiffness: number; damping: number; mass: number } {
  return {
    stiffness: PRESS_SPRING.stiffness,
    damping: PRESS_SPRING.dampingByWorld[world] ?? PRESS_SPRING.damping,
    mass: PRESS_SPRING.mass,
  };
}

/**
 * The Hand — Press Your Seal descent: no easing, no duration, no keyframes.
 * The learner's pointer position drives the seal 1:1; there is nothing to
 * parameterise, and that is the point. Recorded here so the vocabulary is
 * complete and nobody "improves" it with a curve.
 */
export const HAND = {
  easing: "none — 1:1 pointer tracking",
  durationMs: 0,
} as const;

/**
 * Reduced-motion — the SINGLE source of the OS-level signal for labs.
 * Everything (usePrefersReducedMotion, and through it
 * useMergedReducedMotion) reads `matchMedia` through these three
 * helpers, so the query string and SSR/test fallbacks live in one place.
 */
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function reducedMotionList(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(REDUCED_MOTION_QUERY);
}

/** Current OS-level reduced-motion preference (false when matchMedia is unavailable). */
export function getOsReducedMotion(): boolean {
  return reducedMotionList()?.matches ?? false;
}

/** Subscribe to OS-level changes; returns the unsubscribe function. */
export function subscribeOsReducedMotion(onChange: () => void): () => void {
  const mq = reducedMotionList();
  if (!mq) return () => undefined;
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
