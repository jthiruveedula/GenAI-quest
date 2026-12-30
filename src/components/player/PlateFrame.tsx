/**
 * Atlas Plate Frame — the signature framing component (panel M1-12).
 *
 * One frame: a mono coordinate line, a compass mark, the world number
 * STAMPED in the corner and faint contour lines behind it. Applied to the lab and the boss artefact in the player (the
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

import { type ReactNode } from "react";
import "./desk.css";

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
  const stampText = stamp ?? (worldOrder !== undefined ? `W${worldOrder}` : "PLATE");
  return (
    <div className="gq-plate">
      <div className="gq-plate-head">
        <CompassMark />
        <p className="gq-plate-coordinate">{coordinate}</p>
        <span aria-hidden="true" className="gq-plate-stamp">
          {stampText}
        </span>
      </div>
      <div className="gq-plate-body">
        {children}
      </div>
      {caption && <div className="gq-plate-caption">{caption}</div>}
    </div>
  );
}
