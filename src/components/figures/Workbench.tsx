import { Fragment } from "react";
import { arrowHead, delay } from "./figureKit";

const SHEET_PITCH = 6;
const BASE_SHEET_Y = 154;
/* Small sideways jogs so each pile looks stacked by hand. */
const JOG = [0, 1.5, -1, 1, -1.5, 0.5];

type Mark = "pin" | "caret" | null;

const PILES: { name: string; sub: string; x: number; sheets: number; mark: Mark; at: number }[] = [
  { name: "SYSTEM", sub: "pinned", x: 18, sheets: 3, mark: "pin", at: 120 },
  { name: "DOCS", sub: "retrieved", x: 74, sheets: 5, mark: null, at: 200 },
  { name: "REPLY", sub: "writing", x: 130, sheets: 1, mark: "caret", at: 280 },
  { name: "HISTORY", sub: "grows", x: 186, sheets: 6, mark: null, at: 360 },
];

function topSheetY(sheets: number): number {
  return BASE_SHEET_Y - SHEET_PITCH * (sheets - 1);
}

/**
 * The Workbench: everything the model reads sits on the bench as paper
 * piles and is re-read every turn. The bench edge is the context window
 * limit; the old history sheets sliding past it are the next to be lost.
 */
export function Workbench() {
  return (
    <svg viewBox="0 0 320 220" className="gq-figure-art" aria-hidden="true" focusable="false">
      <text
        x={160}
        y={18}
        fontSize={10}
        letterSpacing={1.5}
        textAnchor="middle"
        fill="var(--ink-muted)"
        className="gq-fig-fade"
      >
        THE BENCH IS THE WINDOW
      </text>

      <g className="gq-fig-fade" fill="var(--ink)" fillOpacity={0.24} stroke="var(--border)">
        <rect x={12} y={160} width={232} height={8} rx={1} />
        <rect x={22} y={168} width={6} height={38} />
        <rect x={228} y={168} width={6} height={38} />
      </g>

      {PILES.map((p) => {
        const top = topSheetY(p.sheets);
        return (
          <g key={p.name} className="gq-fig-drop" style={delay(p.at)}>
            {Array.from({ length: p.sheets }, (_, k) => (
              <rect
                key={k}
                x={p.x + JOG[k]}
                y={BASE_SHEET_Y - SHEET_PITCH * k}
                width={44}
                height={5}
                rx={1}
                fill="var(--ink)"
                fillOpacity={0.12}
                stroke="var(--ink-muted)"
                strokeWidth={0.75}
              />
            ))}
            {p.mark === "pin" && <circle cx={p.x + 22} cy={top - 2} r={3} fill="var(--accent)" />}
            {p.mark === "caret" && (
              <path d={`M${p.x + 40} ${top - 10} V${top + 4}`} stroke="var(--accent)" strokeWidth={1.5} />
            )}
          </g>
        );
      })}

      <g transform="rotate(12 214 118)">
        <g
          className="gq-fig-drop"
          style={delay(440)}
          fill="var(--ink)"
          fillOpacity={0.12}
          stroke="var(--accent)"
        >
          <rect x={214} y={118} width={44} height={5} rx={1} />
          <rect x={226} y={112} width={44} height={5} rx={1} />
        </g>
      </g>

      <path
        d="M244 76 V214"
        stroke="var(--accent)"
        strokeWidth={1.5}
        strokeDasharray="4 3"
        className="gq-fig-fade"
        style={delay(80)}
      />

      <path
        d="M40 92 Q124 30 208 80"
        fill="none"
        stroke="var(--ink-muted)"
        strokeWidth={1.25}
        pathLength={100}
        className="gq-fig-draw"
        style={delay(520)}
      />
      <polyline
        points={arrowHead(124, 30, 208, 80)}
        fill="none"
        stroke="var(--ink-muted)"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="gq-fig-fade"
        style={delay(920)}
      />

      <g className="gq-fig-fade" style={delay(600)}>
        {PILES.map((p) => {
          const top = topSheetY(p.sheets);
          return (
            <Fragment key={p.name}>
              <text x={p.x + 22} y={top - 28} fontSize={11} textAnchor="middle" fill="var(--ink)">
                {p.name}
              </text>
              <text x={p.x + 22} y={top - 16} fontSize={10} textAnchor="middle" fill="var(--ink-muted)">
                {p.sub}
              </text>
            </Fragment>
          );
        })}
        <text x={124} y={50} fontSize={10} textAnchor="middle" fill="var(--ink-muted)">
          re-read every turn
        </text>
        <text x={253} y={148} fontSize={10} fill="var(--accent)">
          next to go
        </text>
        <text x={253} y={160} fontSize={10} fill="var(--ink-muted)">
          old turns
        </text>
        <text x={253} y={196} fontSize={10} fill="var(--accent)">
          window
        </text>
        <text x={253} y={208} fontSize={10} fill="var(--accent)">
          limit
        </text>
      </g>
    </svg>
  );
}

Workbench.reading = `On the bench: ${PILES.map((p) => `${p.name}, ${p.sub}`).join("; ")}. All of it is re-read every turn. Old turns past the window limit are next to go.`;
