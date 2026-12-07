/**
 * Press Your Seal — the product's signature interaction (panel M1-9).
 *
 * On a pass, the seal renders UN-pressed above the plate with "Press
 * your seal." The learner presses it themselves: press-and-hold
 * 400 ms, the seal descending 1:1 with hold progress (The Hand — no
 * easing; the finger is the curve), the ink ring spreading with the
 * hold, then an 80 ms-class settle on The Press spring (per-world
 * damping ladder from src/labs/motion.ts) when it sets. A plain tap
 * completes it too. State is ALWAYS saved by the caller before this
 * component renders — the ceremony is never a gate, and ignoring it
 * costs nothing: on a later visit the caller renders `alreadySet`.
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

import { useCallback, useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { pressSpringForWorld } from "../../labs/motion";
import { playSealSet, unlockAudio } from "../../sound/sound";

export const SEAL_HOLD_MS = 400;

export interface PressYourSealProps {
  /** World order 1–6 — picks the Press spring's damping rung. */
  worldOrder: number;
  /** Seal face text (e.g. the waypoint number or the world number). */
  face: string;
  /** Rendered already-pressed, statically (a return visit). */
  alreadySet?: boolean;
  /** Effective reduced motion (shell-merged) — selects the Still Ink form. */
  reducedMotion: boolean;
  /** Called once, from the set handler, after the seal lands. */
  onSet?: () => void;
}

const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

export function PressYourSeal({
  worldOrder,
  face,
  alreadySet = false,
  reducedMotion,
  onSet,
}: PressYourSealProps) {
  const [progress, setProgress] = useState(0);
  const [isSet, setIsSet] = useState(alreadySet);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const setRef = useRef(isSet);
  setRef.current = isSet;

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => stopRaf, [stopRaf]);

  const complete = useCallback(() => {
    if (setRef.current) return;
    stopRaf();
    holdingRef.current = false;
    setProgress(1);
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
  }, [onSet, stopRaf]);

  const beginHold = useCallback(() => {
    if (setRef.current || holdingRef.current) return;
    unlockAudio();
    holdingRef.current = true;
    startRef.current = performance.now();
    const tick = (now: number) => {
      if (!holdingRef.current || startRef.current === null) return;
      const p = Math.min(1, (now - startRef.current) / SEAL_HOLD_MS);
      setProgress(p);
      if (p >= 1) {
        complete();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [complete]);

  const cancelHold = useCallback(() => {
    // An interrupted gesture (pointer cancelled, focus lost) is not a
    // tap: the seal lifts back and nothing is recorded.
    if (setRef.current) return;
    holdingRef.current = false;
    stopRaf();
    setProgress(0);
  }, [stopRaf]);

  const spring = pressSpringForWorld(worldOrder);

  // Still Ink: the ring fills in 4 stepped quarters (opacity only).
  const steppedProgress = Math.floor(progress * 4) / 4;
  const ringProgress = reducedMotion ? steppedProgress : progress;
  // The Hand: descent tracks hold progress 1:1 — no easing, ever.
  const descentPx = reducedMotion || isSet ? 0 : progress * 8;

  const sealFace = (
    <span className="relative grid size-20 place-items-center">
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <circle cx="32" cy="32" r={RING_R + 5} fill="none" stroke="var(--accent)" strokeWidth="1.5" opacity="0.55" />
        <circle
          cx="32"
          cy="32"
          r={RING_R}
          fill={isSet ? "var(--accent)" : "none"}
          fillOpacity={isSet ? 0.16 : 0}
          stroke="var(--accent)"
          strokeWidth="3"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - (isSet ? 1 : ringProgress))}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <span
        className="absolute font-display text-sm font-bold uppercase tracking-wide"
        style={{ color: "var(--accent)" }}
      >
        {face}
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
            data-seal-state="set"
            initial={{ scale: 1.18, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: spring.stiffness, damping: spring.damping, mass: spring.mass }
            }
          >
            {sealFace}
          </m.span>
        )
      ) : (
        <button
          type="button"
          data-seal-state="unpressed"
          aria-pressed={false}
          aria-label="Press your seal — press and hold, or tap, to stamp this survey onto your chart"
          onPointerDown={beginHold}
          onPointerUp={complete}
          onPointerCancel={cancelHold}
          onClick={complete}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
              e.preventDefault();
              beginHold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              complete();
            }
          }}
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
      {!isSet && (
        <p className="max-w-[420px] text-sm text-inkmuted">
          Press and hold — or just tap. Your progress is already saved; the stamp is yours to make.
        </p>
      )}
    </div>
  );
}
