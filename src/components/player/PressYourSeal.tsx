/**
 * Press Your Seal — the product's signature interaction (panel M1-9).
 *
 * On a pass, the seal renders UN-pressed above the plate with "Press
 * your seal." The learner presses it themselves: press-and-hold
 * 400 ms, the seal descending 1:1 with hold progress (The Hand — no
 * easing; the finger is the curve), the ink ring spreading with the
 * hold, then an 80 ms-class settle on The Press spring (per-world
 * damping ladder from src/labs/motion.ts) when it sets.
 *
 * The tap is an accommodation, not an equal path (panel R3 B3): a
 * tap — pointer, key, or a click-only activation from assistive
 * tech — never sets the seal instantly. It runs a COMPRESSED press:
 * the same descent + ring over ~150 ms, then the set. The ritual
 * stays the default experience; the shortcut stays one gesture away
 * and is demoted to a footnote in the copy.
 *
 * State is ALWAYS saved by the caller before this component renders
 * — the ceremony is never a gate, and ignoring it costs nothing: on
 * a later visit the caller renders `alreadySet`.
 *
 * Sound + haptics fire from the set handler only (sound module
 * etiquette: handler-fired, gesture-unlocked, OFF by default): S1
 * "Seal Set" + vibrate(25) where supported.
 *
 * Reduced motion (Still Ink, M1-10): no descent, no spring — the hold
 * fills the seal's double ring in 4 stepped quarters, opacity only,
 * same 400 ms, same agency.
 *
 * Motion law: transform/opacity only, named vocabulary only (SETTLE /
 * The Press / The Hand). The descent is pointer-driven state, not a
 * CSS transition — there is nothing to ease.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { m } from "motion/react";
import { TerritoryEmblem } from "../atlas/emblems";
import "./desk.css";
import { pressSpringForWorld } from "../../labs/motion";
import { playSealSet, unlockAudio } from "../../sound/sound";

export const SEAL_HOLD_MS = 400;
/** The compressed tap press (R3 B3): a tap lands in ~150 ms, never instantly. */
export const SEAL_TAP_MS = 150;

export interface PressYourSealProps {
  /** World order 1–6 — picks the Press spring's damping rung. */
  worldOrder: number;
  /** Seal face text (e.g. the waypoint number or the world number). */
  face: string;
  /** Territory name, lettered around the stamp. */
  territory?: string;
  /** Rendered already-pressed, statically (a return visit). */
  alreadySet?: boolean;
  /** Effective reduced motion (shell-merged) — selects the Still Ink form. */
  reducedMotion: boolean;
  /** Called once, from the set handler, after the seal lands. */
  onSet?: () => void;
}

const RING_R = 34;
const RING_C = 2 * Math.PI * RING_R;

export function PressYourSeal({
  worldOrder,
  face,
  territory,
  alreadySet = false,
  reducedMotion,
  onSet,
}: PressYourSealProps) {
  const hintId = useId();
  const [progress, setProgress] = useState(0);
  const [isSet, setIsSet] = useState(alreadySet);
  const rafRef = useRef<number | null>(null);
  // Synchronous guards — React state lands a render later, and the
  // gesture handlers below must agree within the same event loop turn.
  const doneRef = useRef(alreadySet);
  const progressRef = useRef(0);
  // The live press: "hold" (the 400 ms ritual) or "tap" (the ~150 ms
  // compressed finish). `engaged` remembers a real press drove this
  // gesture, so the trailing click event is not a second activation.
  const modeRef = useRef<"hold" | "tap" | null>(null);
  const engagedRef = useRef(false);
  const setElRef = useRef<HTMLSpanElement | null>(null);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => stopRaf, [stopRaf]);

  const applyProgress = useCallback((p: number) => {
    progressRef.current = p;
    setProgress(p);
  }, []);

  const complete = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    stopRaf();
    modeRef.current = null;
    applyProgress(1);
    setIsSet(true);
    // Handler-fired only (sound etiquette contract): the seal-set
    // moment is caused by THIS gesture, never by an effect.
    unlockAudio();
    playSealSet();
    try {
      navigator.vibrate?.(25);
    } catch {
      /* haptics are a garnish; unsupported platforms stay silent */
    }
    onSet?.();
  }, [applyProgress, onSet, stopRaf]);

  // The button unmounts as the seal sets (a11y M-4): when the set
  // state first renders, land focus on the set seal instead of
  // dropping it to <body>. A return visit (alreadySet) never steals
  // focus — the ref starts at the mounted truth.
  const wasSetRef = useRef(alreadySet);
  useEffect(() => {
    if (isSet && !wasSetRef.current) {
      wasSetRef.current = true;
      setElRef.current?.focus({ preventScroll: true });
    }
  }, [isSet]);

  /**
   * Run a press from the current progress to set. "hold" takes the
   * remaining share of SEAL_HOLD_MS; "tap" takes the remaining share
   * of SEAL_TAP_MS (floored so a late release still reads as a press,
   * never a teleport).
   */
  const runPress = useCallback(
    (mode: "hold" | "tap") => {
      if (doneRef.current) return;
      stopRaf();
      modeRef.current = mode;
      engagedRef.current = true;
      const from = progressRef.current;
      const span = mode === "hold" ? SEAL_HOLD_MS : SEAL_TAP_MS;
      const duration = Math.max(50, span * (1 - from));
      const start = performance.now();
      const tick = (now: number) => {
        if (modeRef.current !== mode) return;
        const p = from + (1 - from) * Math.min(1, (now - start) / duration);
        applyProgress(p);
        if (p >= 1) {
          complete();
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [applyProgress, complete, stopRaf],
  );

  const beginHold = useCallback(() => {
    if (doneRef.current || modeRef.current === "hold") return;
    unlockAudio();
    runPress("hold");
  }, [runPress]);

  /** A released-early press finishes as the compressed tap press. */
  const finishAsTap = useCallback(() => {
    if (doneRef.current || modeRef.current === "tap") return;
    runPress("tap");
  }, [runPress]);

  const cancelHold = useCallback(() => {
    // An interrupted HOLD (pointer cancelled, focus lost) is not a
    // tap: the seal lifts back and nothing is recorded. A tap press
    // already in flight is left to land — interrupting it would make
    // the accommodation feel broken.
    if (doneRef.current || modeRef.current !== "hold") return;
    modeRef.current = null;
    stopRaf();
    applyProgress(0);
  }, [applyProgress, stopRaf]);

  const spring = pressSpringForWorld(worldOrder);

  // Still Ink: the ring fills in 4 stepped quarters (opacity only).
  const steppedProgress = Math.floor(progress * 4) / 4;
  const ringProgress = reducedMotion ? steppedProgress : progress;
  // The Hand: descent tracks hold progress 1:1 — no easing, ever.
  const descentPx = reducedMotion || isSet ? 0 : progress * 8;

  const worldId = `world-0${worldOrder}`;
  const legendId = `${hintId}-legend`;
  const legend = territory ? `Surveyed · ${territory} ·` : "Surveyed · the Latent Atlas ·";

  const sealFace = (
    <span className="relative grid size-32 place-items-center text-[var(--accent)]">
      <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true" focusable="false">
        <circle cx="64" cy="64" r="61" fill="var(--surface)" stroke="currentColor" strokeWidth="1" opacity="0.55" />
        <path id={legendId} d="M64 17a47 47 0 1 1-.1 0" fill="none" />
        <text fontSize="9" fontWeight="700" fontFamily="var(--font-mono)" fill="currentColor">
          <textPath href={`#${legendId}`} textLength="290" lengthAdjust="spacing">
            {legend.toUpperCase()}
          </textPath>
        </text>
        <circle
          cx="64"
          cy="64"
          r={RING_R}
          fill="currentColor"
          fillOpacity={isSet ? 0.12 : 0}
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - (isSet ? 1 : ringProgress))}
          transform="rotate(-90 64 64)"
        />
      </svg>
      <span className="absolute flex flex-col items-center gap-0.5">
        <TerritoryEmblem worldId={worldId} size={28} />
        <span className="font-display text-sm font-bold uppercase tracking-wide">{face}</span>
      </span>
    </span>
  );

  return (
    <div className="flex flex-col items-center gap-2 py-2 text-center">
      {isSet ? (
        alreadySet ? (
          <span data-seal-state="set-static">{sealFace}</span>
        ) : (
          <m.span
            ref={setElRef}
            tabIndex={-1}
            data-seal-state="set"
            className="relative inline-block rounded-full focus-visible:outline-2 focus-visible:outline-offset-4"
            initial={reducedMotion ? false : { scale: 1.18, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: spring.stiffness, damping: spring.damping, mass: spring.mass }
            }
          >
            {sealFace}
            {!reducedMotion && <span aria-hidden="true" className="gq-seal-ink" />}
          </m.span>
        )
      ) : (
        <button
          type="button"
          data-seal-state="unpressed"
          aria-label="Press your seal"
          aria-describedby={hintId}
          onPointerDown={beginHold}
          onPointerUp={finishAsTap}
          onPointerCancel={cancelHold}
          onClick={() => {
            // Click-only activation (assistive tech, voice control):
            // no pointer/key press engaged, so the click IS the
            // gesture — it earns the compressed tap press. A click
            // trailing a real press is ignored: that press is already
            // landing the seal.
            if (!engagedRef.current) finishAsTap();
          }}
          // Enter/Space use the native button click (standard activation).
          onBlur={cancelHold}
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4"
          style={{ transform: `translateY(${descentPx}px)`, touchAction: "none" }}
        >
          {sealFace}
        </button>
      )}
      <p className="font-display text-base font-bold" aria-live="polite">
        {isSet ? "Seal set — this survey is charted." : "Press your seal."}
      </p>
      {/* The hint keeps its room once the seal sets, so the way onward
          does not jump up under the learner's pointer. */}
      {(!isSet || !alreadySet) && (
        <div className={`flex flex-col items-center gap-2${isSet ? " invisible" : ""}`}>
          <p id={hintId} className="max-w-[420px] text-sm text-inkmuted">
            Press and hold to stamp the survey onto your chart. Your progress is already saved;
            the stamp is yours to make.
          </p>
          <p className="max-w-[420px] text-xs text-inkmuted">
            A tap works too — it lands as a shorter press.
          </p>
        </div>
      )}
    </div>
  );
}
