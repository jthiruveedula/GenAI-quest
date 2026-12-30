/**
 * The atlas plate: all six territories on one charted sheet of the night
 * chart. The drawing is presentational (aria-hidden SVG); the territory
 * names are real links laid over it, in route order, with their state in
 * words. Everything here renders from worlds.json and the save alone, so
 * the first frame is already the finished chart.
 *
 * Below 64rem the sheet folds to its title cartouche and the current
 * territory's vignette (atlas-home.css).
 */
import type { CSSProperties, ReactNode } from "react";
import { TerritoryArt, TerritoryVignette } from "../atlas/territory-art";
import { ViewTransitionLink } from "../ViewTransitionLink";
import type { StopState } from "./chart-model";
import type { StopModel } from "./types";
import "./atlas-home.css";

const W = 1120;
const H = 736;

/** Where each landform sits, and where its station and name hang below it. */
const PLATE = [
  { art: [190, 548], scale: 0.8, stn: [190, 648] },
  { art: [465, 500], scale: 0.8, stn: [465, 600] },
  { art: [750, 535], scale: 0.8, stn: [750, 635] },
  { art: [955, 390], scale: 0.8, stn: [955, 508] },
  { art: [875, 112], scale: 0.78, stn: [875, 212] },
  { art: [545, 134], scale: 0.78, stn: [545, 236] },
] as const;

/** Cubic control points of the five legs between neighbouring stations. */
const LEGS = [
  "280 690 350 580",
  "560 640 640 680",
  "900 630 850 516",
  "1100 486 1060 215",
  "760 210 680 300",
] as const;

const STATE_WORD: Record<StopState, string> = {
  charted: "Charted",
  current: "You are here",
  open: "Open",
  locked: "Locked",
};

function graticule(): { grid: string; ticks: string; major: string } {
  let grid = "";
  let ticks = "";
  let major = "";
  for (let x = 80; x < W; x += 80) grid += `M${x} 8V${H - 8}`;
  for (let y = 80; y < H; y += 80) grid += `M8 ${y}H${W - 8}`;
  for (let x = 16; x < W - 8; x += 16) {
    const d = `M${x} 8v${x % 80 ? 4 : 8}M${x} ${H - 8}v${x % 80 ? -4 : -8}`;
    if (x % 80) ticks += d;
    else major += d;
  }
  for (let y = 16; y < H - 8; y += 16) {
    const d = `M8 ${y}h${y % 80 ? 4 : 8}M${W - 8} ${y}h${y % 80 ? -4 : -8}`;
    if (y % 80) ticks += d;
    else major += d;
  }
  return { grid, ticks, major };
}

const GRATICULE = graticule();

const inks = (order: number) =>
  ({ "--art-ink": `var(--scene-w${order})`, "--art-paper": "var(--scene-bg)" }) as CSSProperties;

export function AtlasPlate({
  stops,
  children,
}: {
  stops: readonly StopModel[];
  /** The title cartouche: eyebrow, heading, lede, status and call to action. */
  children: ReactNode;
}) {
  const charted = stops.filter((s) => s.state === "charted").length;
  const here =
    stops.find((s) => s.state === "current") ?? stops[Math.max(0, charted - 1)] ?? stops[0];
  const plotted = stops.slice(0, PLATE.length);

  return (
    <div className="gq-atlas">
      <svg className="gq-atlas__sheet" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        <path className="gq-atlas__grid" d={GRATICULE.grid} />
        <path className="gq-atlas__ticks" d={GRATICULE.ticks + GRATICULE.major} />
        <rect className="gq-atlas__neat" x="8" y="8" width={W - 16} height={H - 16} />
        {plotted.map((s, i) => (
          <g
            key={s.id}
            transform={`translate(${PLATE[i].art[0]} ${PLATE[i].art[1]}) scale(${PLATE[i].scale})`}
            style={inks(s.order)}
          >
            <TerritoryArt worldId={s.id} fogged={s.state === "locked"} />
          </g>
        ))}
        {plotted.slice(1).map((s, i) => {
          const from = PLATE[i].stn;
          const to = PLATE[i + 1].stn;
          const d = `M${from[0]} ${from[1]}C${LEGS[i]} ${to[0]} ${to[1]}`;
          const leg = plotted[i];
          const walked = leg.state === "charted" ? 1 : leg.fill;
          return (
            <g key={s.id}>
              {walked < 1 && <path className="gq-atlas__ahead" d={d} />}
              {walked > 0 && (
                <path
                  className="gq-atlas__walked"
                  d={d}
                  pathLength={1}
                  style={{ "--walked": walked } as CSSProperties}
                />
              )}
            </g>
          );
        })}
        {plotted.map((s, i) => {
          const [x, y] = PLATE[i].stn;
          return (
            <g key={s.id} className="gq-atlas__station" data-state={s.state}>
              {s.state === "current" && <circle className="gq-atlas__halo" cx={x} cy={y} r="24" />}
              <circle className="gq-atlas__disc" cx={x} cy={y} r="14" />
              <text x={x} y={y + 4}>
                {s.state === "charted" ? "✓" : s.order}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="gq-atlas__cart">{children}</div>

      <nav className="gq-atlas__names" aria-label="Chart of territories">
        <ol>
          {plotted.map((s, i) => (
            <li
              key={s.id}
              data-state={s.state}
              style={{
                ...inks(s.order),
                left: `${(PLATE[i].stn[0] / W) * 100}%`,
                top: `${((PLATE[i].stn[1] + 19) / H) * 100}%`,
              }}
            >
              <ViewTransitionLink to={s.href}>
                <span className="gq-atlas__name">{s.name}</span>{" "}
                <span className="gq-atlas__sub">
                  <span className="gq-atlas__kicker">{s.syllabusTitle}</span> ·{" "}
                  {STATE_WORD[s.state]}
                </span>
              </ViewTransitionLink>
            </li>
          ))}
        </ol>
      </nav>

      {here && (
        <div className="gq-atlas__here" style={inks(here.order)}>
          <TerritoryVignette worldId={here.id} />
        </div>
      )}
    </div>
  );
}
