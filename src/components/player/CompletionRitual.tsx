/**
 * CompletionRitual — the clear, told as a journey.
 *
 * A mini chart of the territory's route: waypoints already charted sit
 * inked in place, and the segment just cleared inks on (scaleX, the
 * Trace curve) while the XP banked for this pass counts up. Motion
 * budget 1.2 s, skippable; reduced motion (or Skip) shows the final
 * state at once. Mounted ONLY for a pass earned this session, so a
 * cold load never replays it. Transform/opacity only.
 */

import { useEffect, useState } from "react";
import { animate, m } from "motion/react";
import { TRACE } from "../../labs/motion";

const EASE = [0.45, 0, 0.15, 1] as const;
const TOTAL_S = 1.2;
const VIEW_W = 240;
const PAD = 16;

export interface CompletionRitualProps {
  /** Waypoints in this territory (the chart's stops). */
  total: number;
  /** 1-based position of the stop just cleared. */
  current: number;
  /** XP banked by this pass (0 on a replay). */
  xp: number;
  reducedMotion: boolean;
}

export function CompletionRitual({ total, current, xp, reducedMotion }: CompletionRitualProps) {
  const [skipped, setSkipped] = useState(false);
  const still = reducedMotion || skipped;
  const [shown, setShown] = useState(still ? xp : 0);

  useEffect(() => {
    if (still || xp <= 0) return;
    const controls = animate(0, xp, {
      duration: TOTAL_S - 0.3,
      delay: 0.3,
      ease: EASE,
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [still, xp]);

  const stops = Math.max(total, current, 2);
  const step = (VIEW_W - PAD * 2) / (stops - 1);
  const x = (i: number) => PAD + i * step;
  const done = current - 1; // index of the cleared stop
  const display = still ? xp : shown;

  return (
    <div className="mt-3 flex flex-col items-center">
      <svg
        viewBox={`0 0 ${VIEW_W} 28`}
        role="img"
        aria-label={`Route chart: waypoint ${current} of ${stops} charted`}
        className="w-full max-w-[280px] text-[var(--accent)]"
      >
        <line
          x1={PAD}
          x2={VIEW_W - PAD}
          y1={14}
          y2={14}
          stroke="var(--border)"
          strokeWidth={2}
          strokeDasharray="3 4"
        />
        {done > 0 && (
          <line x1={x(0)} x2={x(done - 1)} y1={14} y2={14} stroke="currentColor" strokeWidth={2} />
        )}
        {done > 0 && (
          <m.line
            x1={x(done - 1)}
            x2={x(done)}
            y1={14}
            y2={14}
            stroke="currentColor"
            strokeWidth={2.5}
            style={{ transformBox: "fill-box", transformOrigin: "0% 50%" }}
            initial={still ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: TRACE.sceneDurationMs / 1000, ease: EASE }}
          />
        )}
        {Array.from({ length: stops }, (_, i) => {
          const charted = i <= done;
          return (
            <m.circle
              key={i}
              cx={x(i)}
              cy={14}
              r={i === done ? 5 : 4}
              fill={charted ? "currentColor" : "var(--bg, transparent)"}
              stroke={charted ? "currentColor" : "var(--border)"}
              strokeWidth={2}
              style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
              initial={still || i !== done ? false : { opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i === done && !still ? 0.4 : 0, duration: 0.2, ease: EASE }}
            />
          );
        })}
      </svg>
      <p className="mt-1 font-mono text-[0.8rem] text-inkmuted">
        <span aria-hidden="true">{xp > 0 ? `+${display} XP` : "Route re-surveyed"}</span>
        <span className="sr-only">{xp > 0 ? `${xp} XP banked` : "Route re-surveyed, no new XP"}</span>
      </p>
      {!still && (
        <button
          type="button"
          onClick={() => {
            setSkipped(true);
            setShown(xp);
          }}
          className="mt-1 font-mono text-[0.7rem] uppercase text-inkmuted underline"
        >
          Skip
        </button>
      )}
    </div>
  );
}
