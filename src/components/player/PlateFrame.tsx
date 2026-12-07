/**
 * Atlas Plate Frame — the signature framing component (panel M1-12).
 *
 * Double-rule border inset 8–12 px, mono coordinate ticks advancing
 * per world, a compass mark, and the world number STAMPED in the
 * corner. Applied to the lab and the boss artefact in the player (the
 * map header, The Chart and the Remotion compositions are other
 * owners' surfaces). The one sanctioned frame-break — a route line
 * crossing the frame edge on territory unlock — is a map concern and
 * is not implemented here.
 *
 * Cinematic F7: the frame takes a `caption` slot rendered as its
 * bottom band — the lower-third. On narrow screens the band sits
 * directly under the frame's inner rule, still attached, never above
 * the machine.
 *
 * Purely presentational and static: no animation lives here, so the
 * reduced-motion form is the same frame (Still Ink by construction).
 */

import type { ReactNode } from "react";

export interface PlateFrameProps {
  /** World order 1–6 — drives the tick count and the corner stamp. */
  worldOrder?: number;
  /** Mono coordinate line, e.g. "W1 · THE TOKEN COAST · SURVEY PLATE". */
  coordinate?: string;
  /** Short corner stamp text; defaults to the world number ("W1"). */
  stamp?: string;
  /** Lower-third caption band (Cinematic F7). */
  caption?: ReactNode;
  children: ReactNode;
}

function CompassMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className="shrink-0 text-[var(--accent)]"
    >
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <polygon points="12,3 14,12 12,21 10,12" fill="currentColor" />
      <polygon points="3,12 12,10 21,12 12,14" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

export function PlateFrame({ worldOrder, coordinate, stamp, caption, children }: PlateFrameProps) {
  // Coordinate ticks advance per world: W1 is a sparse chart, W6 dense.
  const tickCount = 10 + (worldOrder ?? 1) * 3;
  const stampText = stamp ?? (worldOrder !== undefined ? `W${worldOrder}` : "PLATE");
  return (
    <div className="relative rounded-[var(--radius-card)] border-2 border-[var(--ink)] bg-[var(--surface)]">
      {/* the inner rule of the double-rule border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-[calc(var(--radius-card)-4px)] border border-[var(--ink)] opacity-60"
      />
      <div className="relative px-4 pb-4 pt-3 sm:px-5">
        <div className="mb-3 flex items-start gap-2">
          <CompassMark />
          <div className="min-w-0 flex-1">
            {/* coordinate ticks: a mono rule of marks above the plate */}
            <div aria-hidden="true" className="flex justify-between overflow-hidden">
              {Array.from({ length: tickCount }, (_, i) => (
                <span
                  key={i}
                  className="inline-block w-px bg-[var(--ink)] opacity-50"
                  style={{ height: i % 5 === 0 ? 8 : 5 }}
                />
              ))}
            </div>
            {coordinate && (
              <p className="mt-1 truncate font-mono text-[0.65rem] uppercase tracking-[0.08em] text-inkmuted">
                {coordinate}
              </p>
            )}
          </div>
          <span
            aria-hidden="true"
            className="inline-block -rotate-6 rounded-[var(--radius-instrument)] border-2 border-double border-[var(--accent)] px-1.5 py-0.5 font-display text-[0.7rem] font-bold uppercase tracking-wide text-[var(--accent)]"
          >
            {stampText}
          </span>
        </div>
        {children}
        {caption && (
          <div className="mt-3 border-t border-[var(--border)] pt-2 font-mono text-[0.8rem]">
            {caption}
          </div>
        )}
      </div>
    </div>
  );
}
