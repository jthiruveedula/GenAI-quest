/**
 * The gazetteer: one entry per territory, in route order, on themed paper.
 * Its landform, survey question, waypoints and Gatekeeper.
 *
 * `pending` is the first frame, before lesson content has loaded: the same
 * entries at the same size, with unlinked waypoint blanks, so nothing moves
 * when the content arrives (including under a restored scroll position).
 */
import { TerritoryVignette } from "../atlas/territory-art";
import { ViewTransitionLink } from "../ViewTransitionLink";
import { STATUS_LABEL, type DiscModel, type StopModel } from "./types";
import "./atlas-home.css";

function Disc({ d, pending }: { d: DiscModel; pending: boolean }) {
  return (
    <li
      id={d.current ? "current-waypoint" : undefined}
      className={d.current ? "gq-map-anchor" : undefined}
    >
      {pending ? (
        <span className="gq-gz__disc" data-state="locked" aria-hidden="true">
          {d.order}
        </span>
      ) : (
        <ViewTransitionLink
          to={d.href}
          className="gq-gz__disc"
          data-state={d.status}
          data-current={d.current || undefined}
          title={`${d.title} — ${STATUS_LABEL[d.status]}`}
          aria-label={`${d.fork ? "Side survey waypoint" : "Waypoint"} ${d.order}: ${d.title} — ${STATUS_LABEL[d.status]}`}
        >
          <span aria-hidden="true">{d.status === "completed" ? "✓" : d.order}</span>
        </ViewTransitionLink>
      )}
    </li>
  );
}

export function RouteStops({
  stops,
  forkHeading,
  pending = false,
}: {
  stops: readonly StopModel[];
  forkHeading: string;
  pending?: boolean;
}) {
  return (
    <ol className="gq-gz" aria-label="Territories along the route">
      {stops.map((s, i) => (
        <li
          key={s.id}
          className="gq-gz__row"
          data-state={s.state}
          data-world={s.id}
          aria-labelledby={`map-${s.id}`}
        >
          <div className="gq-gz__art">
            <TerritoryVignette worldId={s.id} fogged={s.state === "locked"} />
          </div>
          <div className="gq-gz__body">
            <p className="gq-eyebrow">
              World {s.order} · {s.syllabusTitle} <span className="gq-gz__state">{s.stateText}</span>
            </p>
            <h2 id={`map-${s.id}`} className="gq-gz__name">
              <ViewTransitionLink to={s.href}>{s.name}</ViewTransitionLink>
            </h2>
            {s.question && <p className="gq-gz__question">{s.question}</p>}
            <p className="gq-gz__subtitle">{s.subtitle}</p>

            {s.spine.length > 0 ? (
              <div className="gq-gz__ways">
                <ol className="gq-gz__discs gq-gz__discs--spine" aria-label={`World ${s.order} waypoints`}>
                  {s.spine.map((d) => (
                    <Disc key={d.id} d={d} pending={pending} />
                  ))}
                </ol>
                {s.fork.length > 0 && (
                  <>
                    <span className="gq-gz__sep" aria-hidden="true" />
                    <ol className="gq-gz__discs gq-gz__discs--fork" aria-label={`World ${s.order} side surveys`}>
                      {s.fork.map((d) => (
                        <Disc key={d.id} d={d} pending={pending} />
                      ))}
                    </ol>
                  </>
                )}
              </div>
            ) : (
              <p className="gq-gz__subtitle">Waypoints for this territory are being surveyed.</p>
            )}

            {s.next && (
              <p className="gq-gz__next" data-pending={pending || undefined}>
                <strong>{s.next.title}</strong>
                {s.next.meta}
              </p>
            )}
            {s.forkNote && s.state !== "locked" && (
              <p className="gq-gz__note">
                <strong>{forkHeading}.</strong> {s.forkNote}
              </p>
            )}

            <ViewTransitionLink to={s.gate.href} className="gq-gz__gate">
              <span className="gq-gz__gate-glyph" aria-hidden="true">
                ◆
              </span>
              <span className="gq-gz__gate-title">
                Boss — Gatekeeper of {s.name}: {s.gate.title}
              </span>
              <span className="gq-gz__gate-state">{s.gate.stateText}</span>
            </ViewTransitionLink>
            {s.gate.line && (
              <p className="gq-gz__gate-line" data-pending={pending || undefined}>
                {s.gate.line}
              </p>
            )}
          </div>
          {i < stops.length - 1 && (
            <span
              className="gq-stop__fill"
              aria-hidden="true"
              data-fill={s.fill}
              style={{ transform: `scaleX(${s.fill})` }}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
