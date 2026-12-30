import type { ReactNode } from "react";
import { rankForXp } from "../engine";
import { useProgress } from "./progress-context";
import { xpMeta } from "./xp-meta";

const RADIUS = 19;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Rank ring (design-system §8.3): the current rank band as a gold arc round
 * the rank seal (`children`). Gold never carries the value alone — the header
 * sets it in words beside the ring, and the progressbar has a text value.
 * The arc moves by stroke-dashoffset (never layout) and lands instantly under
 * reduced motion via the global kill-switch.
 */
export function XpBar({ children }: { children?: ReactNode }) {
  const { progress } = useProgress();
  const xp = progress.lifetimeXp;
  const floor = rankForXp(xp).minLifetimeXp;
  const { next, label } = xpMeta(xp);
  const span = next ? next.minLifetimeXp - floor : 1;
  const frac = next ? Math.min(1, Math.max(0, (xp - floor) / span)) : 1;

  return (
    <div
      role="progressbar"
      aria-label="Experience progress"
      aria-valuemin={floor}
      aria-valuemax={next ? next.minLifetimeXp : xp}
      aria-valuenow={xp}
      aria-valuetext={label}
      className="gq-ring"
    >
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
        <circle cx="22" cy="22" r={RADIUS} fill="none" stroke="var(--border-strong)" strokeWidth="1" />
        <circle
          className="gq-ring__arc"
          cx="22"
          cy="22"
          r={RADIUS}
          fill="none"
          stroke="var(--xp)"
          strokeWidth="4"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - frac)}
          transform="rotate(-90 22 22)"
        />
        <circle cx="22" cy="22" r="14" fill="none" stroke="var(--brand)" strokeWidth="1" />
      </svg>
      {children}
    </div>
  );
}
