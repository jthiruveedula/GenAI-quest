import type { CSSProperties, ReactNode } from "react";
import { TerritoryArt } from "../atlas/territory-art";
import { ViewTransitionLink } from "../ViewTransitionLink";
import type { LevelStopModel } from "./types";
import { PLATE_ART, PLATE_H, PLATE_W, plateStations } from "./world-plate-model";
import "./world.css";

/**
 * The header plate of a world page: a night-chart sheet where the route walks
 * across the world's own landform. `children` is the title block. From 64rem
 * the stations are links laid over the drawing; below that the drawing is
 * decoration, because the list underneath carries every link.
 */
export function WorldPlate({
  worldId,
  order,
  fogged,
  stops,
  summary,
  children,
}: {
  worldId: string;
  order: number;
  fogged: boolean;
  stops: readonly LevelStopModel[];
  /** Text alternative for the drawn route. */
  summary: string;
  children: ReactNode;
}) {
  const points = plateStations(worldId, stops.length);
  const ink = `var(--scene-w${order})`;
  return (
    <section
      data-scene=""
      aria-labelledby="world-title"
      className="gq-plate"
      style={{ "--plate-ink": ink, "--art-ink": ink, "--art-paper": "var(--scene-bg)" } as CSSProperties}
    >
      <div className="gq-plate__title">{children}</div>
      <div className="gq-plate__frame">
        <div className="gq-plate__stage">
          <svg className="gq-plate__svg" viewBox={`0 0 ${PLATE_W} ${PLATE_H}`} role="img" aria-label={summary}>
            <g transform={`translate(${PLATE_ART.x} ${PLATE_ART.y}) scale(${PLATE_ART.scale})`}>
              <TerritoryArt worldId={worldId} fogged={fogged} />
            </g>
            <g className="gq-plate__route">
              {points.slice(1).map(([x, y], i) => (
                <line
                  key={stops[i]!.key}
                  data-walked={stops[i]!.state === "charted" || undefined}
                  x1={points[i]![0]}
                  y1={points[i]![1]}
                  x2={x}
                  y2={y}
                />
              ))}
            </g>
          </svg>
          <ul className="gq-plate__ports" aria-label="Stations on the chart">
            {stops.map((s, i) => (
              <li
                key={s.key}
                style={{ left: `${(points[i]![0] / PLATE_W) * 100}%`, top: `${(points[i]![1] / PLATE_H) * 100}%` }}
              >
                <ViewTransitionLink
                  to={s.href}
                  className="gq-port"
                  data-state={s.state}
                  data-gate={s.key === "boss" || undefined}
                  title={s.title}
                  aria-label={s.ariaLabel}
                >
                  <span aria-hidden="true">
                    {s.state === "charted" ? "✓" : s.key === "boss" ? "◆" : s.marker}
                  </span>
                </ViewTransitionLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
