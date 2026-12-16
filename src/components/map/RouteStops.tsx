import { useRef } from "react";
import { ViewTransitionLink } from "../ViewTransitionLink";
import "./map.css";
import { railScene } from "./rail-scene";
import { STATUS_LABEL, type DiscModel, type StopModel } from "./types";
import { useChartScene } from "./useChartScene";

function Disc({ d }: { d: DiscModel }) {
  return (
    <li
      id={d.current ? "current-waypoint" : undefined}
      className={d.current ? "gq-map-anchor" : undefined}
    >
      <ViewTransitionLink
        to={d.href}
        className="gq-disc"
        data-state={d.status}
        data-current={d.current ? "true" : undefined}
        title={d.title}
        aria-label={`${d.fork ? "Side survey waypoint" : "Waypoint"} ${d.order}: ${d.title} — ${STATUS_LABEL[d.status]}`}
      >
        <span aria-hidden="true">{d.status === "completed" ? "✓" : d.order}</span>
      </ViewTransitionLink>
    </li>
  );
}

/**
 * The six territories as stops along ONE route — the 10k-px scroll of
 * cards compressed to a chart you travel down. Each stop carries its
 * waypoints as a strip of discs (links, in DOM order) instead of a row
 * each; the brass rail between stops is the learner's travelled distance.
 */
export function RouteStops({
  stops,
  forkHeading,
}: {
  stops: readonly StopModel[];
  forkHeading: string;
}) {
  const ref = useRef<HTMLOListElement>(null);
  const armed = useChartScene(ref, railScene);

  return (
    <ol ref={ref} className="gq-route" aria-label="Territories along the route">
      {stops.map((s, i) => (
        <li
          key={s.id}
          className="gq-stop"
          data-state={s.state}
          data-world={s.id}
          aria-labelledby={`map-${s.id}`}
        >
          <span className="gq-stop__marker" aria-hidden="true">
            {s.state === "current" && <span aria-hidden="true" />}
            {s.state === "charted" ? "✓" : s.order}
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
          <p className="gq-eyebrow">
            World {s.order} · {s.syllabusTitle}
          </p>
          <h2 id={`map-${s.id}`} className="gq-stop__name">
            <ViewTransitionLink to={s.href}>{s.name}</ViewTransitionLink>
          </h2>
          {s.question && <p className="gq-stop__q">{s.question}</p>}
          <p className="gq-stop__meta">
            {s.subtitle} · {s.stateText}
          </p>

          {s.spine.length > 0 || s.fork.length > 0 ? (
            <>
              <ol className="gq-discs" aria-label={`World ${s.order} waypoints`}>
                {s.spine.map((d) => (
                  <Disc key={d.id} d={d} />
                ))}
              </ol>
              {s.next && (
                <p className="gq-stop__meta">
                  <strong className="gq-stop__title">{s.next.title}</strong>
                  <br />
                  {s.next.meta}
                </p>
              )}
              {s.fork.length > 0 && s.forkNote && (
                <>
                  <p className="gq-fork-note">
                    <strong>{forkHeading}</strong>
                    <br />
                    {s.forkNote}
                  </p>
                  <ol className="gq-discs" aria-label={`World ${s.order} side surveys`}>
                    {s.fork.map((d) => (
                      <Disc key={d.id} d={d} />
                    ))}
                  </ol>
                </>
              )}
            </>
          ) : (
            <p className="gq-stop__meta">Waypoints for this territory are being surveyed.</p>
          )}

          <ViewTransitionLink to={s.gate.href} className="gq-gate">
            <span className="gq-gate__glyph" aria-hidden="true">
              ◆
            </span>
            <span className="gq-gate__title">
              Boss — Gatekeeper of {s.name}: {s.gate.title}
            </span>
            <span className="gq-gate__state">{s.gate.stateText}</span>
          </ViewTransitionLink>
          {s.gate.line && <p className="gq-stop__meta">{s.gate.line}</p>}
        </li>
      ))}
    </ol>
  );
}
