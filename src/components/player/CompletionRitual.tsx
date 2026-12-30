/**
 * The completion plate: what a cleared waypoint (or a fallen Gatekeeper)
 * looks like. The territory's art, the seal, the departure line, this
 * world's route with the new leg inking once, the XP banked against the
 * next rank and one way onward. Everything is in the document at once;
 * reduced motion shows the finished plate.
 */

import type { ReactNode } from "react";
import { nextRank } from "../../engine/ranks";
import { TerritoryVignette } from "../atlas/territory-art";
import "./desk.css";

const VIEW_W = 360;
const PAD = 18;
const MID = 18;

export interface CompletionRouteProps {
  /** Waypoints in this territory (the chart's stops). */
  total: number;
  /** 1-based position of the stop just cleared. */
  current: number;
  reducedMotion: boolean;
}

export function CompletionRoute({ total, current, reducedMotion }: CompletionRouteProps) {
  const stops = Math.max(total, current, 2);
  const step = (VIEW_W - PAD * 2) / (stops - 1);
  const x = (i: number) => PAD + i * step;
  const done = current - 1; // index of the cleared stop
  const radius = Math.min(13, step / 2 - 3);
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${MID * 2}`}
      role="img"
      aria-label={`Route chart: waypoint ${current} of ${stops} charted`}
      className="gq-completion-route"
    >
      <line
        x1={PAD}
        x2={VIEW_W - PAD}
        y1={MID}
        y2={MID}
        stroke="var(--border-strong)"
        strokeWidth={2}
        strokeDasharray="2 5"
      />
      {done > 0 && (
        <line x1={x(0)} x2={x(done)} y1={MID} y2={MID} stroke="currentColor" strokeWidth={2.5} />
      )}
      {current < stops && (
        // The leg onward to the next survey, inked once.
        <line
          x1={x(done)}
          x2={x(current)}
          y1={MID}
          y2={MID}
          pathLength={1}
          stroke="currentColor"
          strokeWidth={2.5}
          className={reducedMotion ? undefined : "gq-leg-new"}
        />
      )}
      {Array.from({ length: stops }, (_, i) => {
        const charted = i <= done;
        return (
          <g key={i}>
            <circle
              cx={x(i)}
              cy={MID}
              r={radius}
              fill={charted ? "currentColor" : "var(--surface)"}
              stroke={charted || i === current ? "currentColor" : "var(--border-strong)"}
              strokeWidth={2}
            />
            {charted ? (
              <path
                d={`M${x(i) - 4} ${MID}l3 3 5-6`}
                fill="none"
                stroke="var(--surface)"
                strokeWidth={2}
              />
            ) : (
              <text
                x={x(i)}
                y={MID + 4.5}
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fontFamily="var(--font-mono)"
                fill="var(--ink-muted)"
              >
                {i + 1}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** XP banked by this pass, read against the next rank. */
export function CompletionXp({
  xp,
  note,
  lifetimeXp,
}: {
  xp: number;
  /** The words that follow a fresh award. */
  note: string;
  lifetimeXp: number;
}) {
  const rank = nextRank(lifetimeXp);
  const ratio = rank ? Math.min(1, lifetimeXp / rank.minLifetimeXp) : 1;
  return (
    <div className="gq-completion-xp">
      <p className="gq-completion-gain">
        {xp > 0 ? (
          <>
            +{xp} XP <span className="gq-completion-note">{note}</span>
          </>
        ) : (
          "Route re-surveyed"
        )}
      </p>
      <div className="gq-completion-rank">
        <div className="gq-completion-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${ratio})` }} />
        </div>
        <p>
          {rank ? (
            <>
              <span>
                {lifetimeXp} / {rank.minLifetimeXp} XP
              </span>
              <span>
                {rank.minLifetimeXp - lifetimeXp} to {rank.name}
              </span>
            </>
          ) : (
            <span>{lifetimeXp} XP · top rank</span>
          )}
        </p>
      </div>
    </div>
  );
}

export interface CompletionRitualProps {
  worldId: string;
  /** Id of the heading that names the plate. */
  titleId: string;
  title: string;
  /** The line under the heading: how this pass was banked. */
  summary: ReactNode;
  children: ReactNode;
}

export function CompletionRitual({ worldId, titleId, title, summary, children }: CompletionRitualProps) {
  return (
    <section aria-labelledby={titleId} id="survey-charted" className="gq-completion">
      <div className="gq-completion-band">
        <TerritoryVignette worldId={worldId} />
      </div>
      <div className="gq-completion-body">
        <h2 id={titleId} className="gq-h2">
          {title}
        </h2>
        <p className="mt-1 font-mono text-[0.8rem] text-inkmuted empty:hidden">{summary}</p>
        {children}
      </div>
    </section>
  );
}
