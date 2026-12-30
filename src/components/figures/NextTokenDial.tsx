import { Fragment } from "react";
import { arrowHead, delay, donutWedge, polar, r2 } from "./figureKit";

const CX = 160;
const CY = 132;
const R_IN = 52;
const R_OUT = 88;

/* Chances for the token after the illustration prompt "The cat sat on the". */
const SHARES = [
  { token: "mat", pct: 46, fill: "var(--accent)", opacity: 1, pctInk: "var(--bg)", wordInk: "var(--accent)", anchor: "end" },
  { token: "floor", pct: 22, fill: "var(--ink)", opacity: 0.32, pctInk: "var(--ink)", wordInk: "var(--ink)", anchor: "start" },
  { token: "sofa", pct: 14, fill: "var(--ink)", opacity: 0.2, pctInk: "var(--ink)", wordInk: "var(--ink)", anchor: "start" },
  { token: "other", pct: 18, fill: "var(--ink)", opacity: 0.1, pctInk: "var(--ink)", wordInk: "var(--ink-muted)", anchor: "end" },
] as const;

/* The top token is centred at the upper left, where its label has room. */
const START = -131.4;

const WEDGES = SHARES.map((s, i) => {
  const before = SHARES.slice(0, i).reduce((sum, x) => sum + x.pct, 0);
  const a0 = START + before * 3.6;
  const a1 = a0 + s.pct * 3.6;
  return { ...s, a0, a1, mid: (a0 + a1) / 2 };
});

const TICKS = Array.from({ length: 20 }, (_, i) => {
  const [x0, y0] = polar(CX, CY, 92, i * 18);
  const [x1, y1] = polar(CX, CY, 97, i * 18);
  return `M${x0} ${y0} L${x1} ${y1}`;
}).join(" ");

/**
 * The Next-Token Dial: the prompt so far enters from below and the dial
 * shows the chance of every token that could come next. The wedges fade
 * in one by one; there is no needle, nothing sweeps onto a winner.
 */
export function NextTokenDial() {
  return (
    <svg viewBox="0 0 320 300" className="gq-figure-art" aria-hidden="true" focusable="false">
      <text x={160} y={18} fontSize={10} letterSpacing={1.5} textAnchor="middle" fill="var(--ink-muted)" className="gq-fig-fade">
        NEXT-TOKEN CHANCES
      </text>
      <text x={160} y={31} fontSize={10} textAnchor="middle" fill="var(--ink-muted)" className="gq-fig-fade">
        example values
      </text>

      <g className="gq-fig-fade">
        <rect x={36} y={254} width={248} height={32} rx={4} fill="var(--surface)" stroke="var(--border)" />
        <text x={48} y={274} fontSize={10} letterSpacing={1} fill="var(--ink-muted)">
          TEXT IN
        </text>
        <text x={110} y={274} fontSize={12} fill="var(--ink)" textLength={129.6} lengthAdjust="spacing">
          The cat sat on the
        </text>
        <path d="M244 262 V278" stroke="var(--accent)" strokeWidth={1.5} />
      </g>
      <path d="M160 252 V236" fill="none" stroke="var(--accent)" strokeWidth={1.5} pathLength={100} className="gq-fig-draw" style={delay(120)} />
      <polyline
        points={arrowHead(160, 252, 160, 234, 6)}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="gq-fig-fade"
        style={delay(440)}
      />

      <g className="gq-fig-fade" style={delay(160)}>
        <path d={TICKS} fill="none" stroke="var(--ink-muted)" strokeWidth={1} strokeLinecap="round" />
        <circle cx={CX} cy={CY} r={R_OUT} fill="none" stroke="var(--border)" />
        <circle cx={CX} cy={CY} r={R_IN} fill="none" stroke="var(--border)" />
        <circle cx={CX} cy={CY} r={44} fill="var(--surface)" stroke="var(--border)" />
        <text x={CX} y={127} fontSize={10} letterSpacing={1} textAnchor="middle" fill="var(--ink-muted)">
          NEXT
        </text>
        <text x={CX} y={141} fontSize={10} letterSpacing={1} textAnchor="middle" fill="var(--ink-muted)">
          TOKEN
        </text>
      </g>

      {WEDGES.map((w, i) => (
        <path
          key={w.token}
          d={donutWedge(CX, CY, R_IN, R_OUT, w.a0, w.a1)}
          fill={w.fill}
          fillOpacity={w.opacity}
          stroke="var(--bg)"
          strokeWidth={2}
          strokeLinejoin="round"
          className="gq-fig-fade"
          style={delay(240 + i * 90)}
        />
      ))}

      <g className="gq-fig-fade" style={delay(620)}>
        {WEDGES.map((w) => {
          const [px, py] = polar(CX, CY, 70, w.mid);
          const [lx, ly] = polar(CX, CY, 110, w.mid);
          return (
            <Fragment key={w.token}>
              <text x={px} y={r2(py + 4)} fontSize={11} textAnchor="middle" fill={w.pctInk}>
                {`${w.pct}%`}
              </text>
              <text x={lx} y={r2(ly + 4)} fontSize={12} textAnchor={w.anchor} fill={w.wordInk}>
                {w.token}
              </text>
            </Fragment>
          );
        })}
      </g>
    </svg>
  );
}

NextTokenDial.reading = `Example values. Text in: The cat sat on the. Next-token chances: ${SHARES.map((s) => `${s.token} ${s.pct}%`).join(", ")}.`;
