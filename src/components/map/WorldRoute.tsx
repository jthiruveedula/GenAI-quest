import { ViewTransitionLink } from "../ViewTransitionLink";
import type { LevelStopModel } from "./types";
import "./world.css";

/**
 * One column of a world's survey: a ruled heading over its waypoints in DOM
 * order. A leg is inked solid once the waypoint above it is charted, drawn
 * that way on first paint. The whole text block of a row is the link.
 */
export function WorldRoute({
  stops,
  label,
  heading,
  note,
}: {
  stops: readonly LevelStopModel[];
  label: string;
  heading: string;
  note?: string;
}) {
  return (
    <div>
      <h2 className="gq-survey__head">{heading}</h2>
      {note && <p className="gq-survey__note">{note}</p>}
      <ol className="gq-survey" aria-label={label}>
        {stops.map((s) => (
          <li
            key={s.key}
            className={`gq-survey__stop${s.current ? " gq-map-anchor" : ""}`}
            data-state={s.state}
            data-gate={s.key === "boss" || undefined}
          >
            <span className="gq-survey__marker" aria-hidden="true">
              <span>{s.state === "charted" ? "✓" : s.key === "boss" ? "◆" : s.marker}</span>
            </span>
            <ViewTransitionLink to={s.href} className="gq-survey__link" aria-label={s.ariaLabel}>
              <span className="gq-survey__title">{s.title}</span>
              {s.subtitle && <span className="gq-survey__sub">{s.subtitle}</span>}
              <span className="gq-survey__meta">{s.meta}</span>
            </ViewTransitionLink>
          </li>
        ))}
      </ol>
    </div>
  );
}
