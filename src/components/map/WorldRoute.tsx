import { useRef } from "react";
import { ViewTransitionLink } from "../ViewTransitionLink";
import "./map.css";
import { railScene } from "./rail-scene";
import type { LevelStopModel } from "./types";
import { useChartScene } from "./useChartScene";

/**
 * A world's waypoints along its own route — the home chart's language at
 * territory scale. One rail, one brass fill per charted leg, the current
 * waypoint lit. Rows are links in DOM order; the whole row is the target.
 */
export function WorldRoute({
  stops,
  label,
  eyebrow,
  heading,
  note,
}: {
  stops: readonly LevelStopModel[];
  label: string;
  eyebrow?: string;
  heading?: string;
  note?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const armed = useChartScene(ref, railScene);
  return (
    <div ref={ref}>
      {heading && (
        <>
          {eyebrow && <p className="gq-eyebrow">{eyebrow}</p>}
          <h2 className="gq-stop__name" style={{ marginBottom: "0.25rem" }}>
            {heading}
          </h2>
          {note && <p className="gq-fork-note" style={{ marginTop: 0, marginBottom: "1.5rem" }}>{note}</p>}
        </>
      )}
      <ol className="gq-route" aria-label={label}>
        {stops.map((s, i) => (
          <li
            key={s.key}
            className={`gq-stop${s.current ? " gq-map-anchor" : ""}`}
            data-state={s.state}
          >
            <span className="gq-stop__marker" aria-hidden="true">
              {s.state === "current" && <span aria-hidden="true" />}
              {s.state === "charted" ? "✓" : s.marker}
            </span>
            {i < stops.length - 1 && (
              <span className="gq-stop__seg" aria-hidden="true">
                <span
                  className="gq-stop__fill"
                  data-fill={s.fill}
                  style={{ transform: `scaleY(${armed ? 0 : s.fill})` }}
                />
              </span>
            )}
            <ViewTransitionLink to={s.href} className="gq-level__link" aria-label={s.ariaLabel}>
              <span className="gq-level__title">{s.title}</span>
              {s.subtitle && <span className="gq-level__sub">{s.subtitle}</span>}
              <span className="gq-stop__meta" style={{ display: "block" }}>
                {s.meta}
              </span>
            </ViewTransitionLink>
          </li>
        ))}
      </ol>
    </div>
  );
}
