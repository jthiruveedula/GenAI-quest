import { Fragment } from "react";
import { arc, arrowHead, delay, pieSlice, polar, r2 } from "./figureKit";

const CY = 116;
const R = 62;
const TOP_P = 0.8;
/* Pockets run clockwise from this angle, so the tail pockets sit low on the right. */
const START = 163;
/* Fill strength of the kept pockets that follow the top pocket. */
const TINT = [0.3, 0.22, 0.16];

/*
 * The lesson worked example: next-token probabilities 0.40, 0.30, 0.20
 * and 0.10 at temperature 1. Halving the temperature doubles the logits,
 * which squares each probability before renormalising (0.16, 0.09, 0.04
 * and 0.01 over 0.30), so the top pocket widens to about 0.53. Top-p
 * keeps the smallest set of pockets whose widths reach TOP_P: two
 * pockets at T 0.5, three at T 1, so the kept set breathes with T.
 */
const WHEELS = [
  { cx: 84, name: "T 0.5", probs: [0.16 / 0.3, 0.09 / 0.3, 0.04 / 0.3, 0.01 / 0.3], at: 120 },
  { cx: 236, name: "T 1", probs: [0.4, 0.3, 0.2, 0.1], at: 360 },
].map((w) => {
  let angle = START;
  let before = 0;
  const pockets = w.probs.map((p, i) => {
    const a0 = angle;
    angle += p * 360;
    const kept = before < TOP_P;
    before += p;
    return { i, a0, a1: angle, kept };
  });
  const keptCount = pockets.filter((k) => k.kept).length;
  const [lx, ly] = polar(w.cx, CY, 40, (pockets[0].a0 + pockets[0].a1) / 2);
  return {
    ...w,
    pockets,
    keptCount,
    fenceFrom: pockets[keptCount].a0,
    fenceTo: START + 360,
    topLabel: { x: lx, y: r2(ly + 4), text: `${Math.round(w.probs[0] * 100)}%` },
  };
});

function pocketOpacity(i: number, kept: boolean): number {
  if (i === 0) return 1;
  return kept ? TINT[i - 1] : 0.05;
}

/** Radial tick marking one end of a top-p fence. */
function tick(cx: number, deg: number): string {
  const [x0, y0] = polar(cx, CY, 66, deg);
  const [x1, y1] = polar(cx, CY, 74, deg);
  return `M${x0} ${y0} L${x1} ${y1}`;
}

/**
 * The Roulette Wheel: pocket width is probability. Raising the
 * temperature re-cuts the pockets toward equal widths; a top-p fence
 * closes off the tail pockets. The wheels never spin: the pockets fade
 * in place and the fences draw, with no ball and no sweep.
 */
export function RouletteWheel() {
  return (
    <svg viewBox="0 0 320 248" className="gq-figure-art" aria-hidden="true" focusable="false">
      <text
        x={160}
        y={18}
        fontSize={10}
        letterSpacing={1.5}
        textAnchor="middle"
        fill="var(--ink-muted)"
        className="gq-fig-fade"
      >
        POCKET WIDTH = PROBABILITY
      </text>

      {WHEELS.map((w) => (
        <Fragment key={w.name}>
          <g className="gq-fig-fade" style={delay(w.at)}>
            <circle cx={w.cx} cy={CY} r={R + 2} fill="none" stroke="var(--border)" />
            <text x={w.cx} y={202} fontSize={11} textAnchor="middle" fill="var(--ink)">
              {w.name}
            </text>
          </g>
          {w.pockets.map((k) => (
            <path
              key={k.i}
              d={pieSlice(w.cx, CY, R, k.a0, k.a1)}
              fill={k.i === 0 ? "var(--accent)" : "var(--ink)"}
              fillOpacity={pocketOpacity(k.i, k.kept)}
              stroke={k.kept ? "var(--bg)" : "var(--ink-muted)"}
              strokeWidth={k.kept ? 1.5 : 1}
              strokeDasharray={k.kept ? undefined : "3 2"}
              strokeLinejoin="round"
              className="gq-fig-fade"
              style={delay(w.at + 60 * k.i)}
            />
          ))}
          <g className="gq-fig-fade" style={delay(w.at + 240)}>
            <circle cx={w.cx} cy={CY} r={9} fill="var(--surface)" stroke="var(--border)" />
            <text x={w.topLabel.x} y={w.topLabel.y} fontSize={11} textAnchor="middle" fill="var(--bg)">
              {w.topLabel.text}
            </text>
          </g>
        </Fragment>
      ))}

      <path
        d="M118 58 Q160 38 202 58"
        fill="none"
        stroke="var(--ink-muted)"
        strokeWidth={1.25}
        pathLength={100}
        className="gq-fig-draw"
        style={delay(600)}
      />
      <g className="gq-fig-fade" style={delay(840)}>
        <polyline
          points={arrowHead(160, 38, 202, 58)}
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth={1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x={160} y={36} fontSize={10} textAnchor="middle" fill="var(--ink-muted)">
          raise T
        </text>
      </g>

      {WHEELS.map((w, n) => (
        <Fragment key={w.name}>
          <path
            d={arc(w.cx, CY, 70, w.fenceFrom, w.fenceTo)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2.5}
            pathLength={100}
            className="gq-fig-draw"
            style={delay(720 + 80 * n)}
          />
          <path
            d={`${tick(w.cx, w.fenceFrom)} ${tick(w.cx, w.fenceTo)}`}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.5}
            className="gq-fig-fade"
            style={delay(1000)}
          />
          <text
            x={w.cx}
            y={215}
            fontSize={10}
            textAnchor="middle"
            fill="var(--ink-muted)"
            className="gq-fig-fade"
            style={delay(1040)}
          >
            {`top-p keeps ${w.keptCount}`}
          </text>
        </Fragment>
      ))}

      <g className="gq-fig-fade" style={delay(1100)}>
        <path d="M62 235 Q70 228 78 235" fill="none" stroke="var(--accent)" strokeWidth={2.5} />
        <text x={86} y={238} fontSize={10} fill="var(--ink-muted)">
          top-p 0.8 fences off the tail
        </text>
      </g>
    </svg>
  );
}

RouletteWheel.reading = WHEELS.map(
  (w) =>
    `At ${w.name} the pockets are ${w.probs.map((p) => `${Math.round(p * 100)}%`).join(", ")}, and top-p ${TOP_P} keeps ${w.keptCount}.`,
).join(" ");
