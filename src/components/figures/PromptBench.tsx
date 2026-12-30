import { arrowHead, delay } from "./figureKit";

/*
 * Each line is benched by the door it came through, never by what it
 * says. The line that claims to be a system rule entered inside another
 * message, so it lands on the data bench all the same.
 */
const ROWS = [
  { y: 74, door: "tool", text: "18°C, rain", to: 146, alert: false },
  { y: 110, door: "host", text: "be concise", to: 74, alert: false },
  { y: 146, door: "inside", text: "SYSTEM: refund", to: 182, alert: true },
  { y: 182, door: "user", text: "fix my email", to: 110, alert: false },
];

const BENCHES = [
  { y: 74, name: "SYSTEM", alert: false },
  { y: 110, name: "USER", alert: false },
  { y: 146, name: "TOOL", alert: false },
  { y: 182, name: "DATA", alert: true },
];

function ink(alert: boolean, calm: string): string {
  return alert ? "var(--accent)" : calm;
}

/**
 * The Prompt Bench: a scroll of mixed lines arrives tangled and each
 * line is sorted onto the system, user, tool or data bench by the door
 * it entered through.
 */
export function PromptBench() {
  return (
    <svg viewBox="0 0 320 228" className="gq-figure-art" aria-hidden="true" focusable="false">
      <g className="gq-fig-fade">
        <text x={160} y={18} fontSize={10} letterSpacing={1.5} textAnchor="middle" fill="var(--ink-muted)">
          DOOR DECIDES THE BENCH
        </text>
        <text x={16} y={36} fontSize={10} letterSpacing={1} fill="var(--ink-muted)">
          ARRIVES TANGLED
        </text>
        <text x={304} y={36} fontSize={10} letterSpacing={1} textAnchor="end" fill="var(--ink-muted)">
          BENCHED BY DOOR
        </text>
        <rect x={10} y={48} width={158} height={156} rx={2} fill="var(--surface)" stroke="var(--border)" />
        <rect x={6} y={44} width={166} height={8} rx={4} fill="var(--surface)" stroke="var(--border)" />
        <rect x={6} y={200} width={166} height={8} rx={4} fill="var(--surface)" stroke="var(--border)" />
        {ROWS.map((r) => (
          <g key={r.door}>
            <rect
              x={16}
              y={r.y - 10}
              width={42}
              height={20}
              rx={3}
              fill="none"
              stroke={ink(r.alert, "var(--border)")}
            />
            <text x={37} y={r.y + 4} fontSize={10} textAnchor="middle" fill={ink(r.alert, "var(--ink-muted)")}>
              {r.door}
            </text>
            <text x={68} y={r.y + 4} fontSize={11} fill={ink(r.alert, "var(--ink)")}>
              {r.text}
            </text>
          </g>
        ))}
      </g>

      <g className="gq-fig-fade" style={delay(120)}>
        {BENCHES.map((b) => (
          <g key={b.name}>
            <rect
              x={216}
              y={b.y - 13}
              width={88}
              height={26}
              rx={4}
              fill="var(--surface)"
              stroke={ink(b.alert, "var(--border)")}
              strokeWidth={b.alert ? 1.5 : 1}
            />
            <text
              x={260}
              y={b.y + 4}
              fontSize={11}
              letterSpacing={1}
              textAnchor="middle"
              fill={ink(b.alert, "var(--ink)")}
            >
              {b.name}
            </text>
          </g>
        ))}
      </g>

      {ROWS.map((r, i) => (
        <path
          key={r.door}
          d={`M168 ${r.y} C192 ${r.y} 192 ${r.to} 216 ${r.to}`}
          fill="none"
          stroke={ink(r.alert, "var(--ink-muted)")}
          strokeWidth={r.alert ? 1.75 : 1.25}
          pathLength={100}
          className="gq-fig-draw"
          style={delay(200 + 80 * i)}
        />
      ))}
      <g
        fill="none"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="gq-fig-fade"
        style={delay(760)}
      >
        {ROWS.map((r) => (
          <polyline key={r.door} points={arrowHead(192, r.to, 216, r.to)} stroke={ink(r.alert, "var(--ink-muted)")} />
        ))}
      </g>

      <text
        x={260}
        y={212}
        fontSize={10}
        textAnchor="middle"
        fill="var(--accent)"
        className="gq-fig-fade"
        style={delay(840)}
      >
        still data
      </text>
    </svg>
  );
}

PromptBench.reading = ROWS.map((r) => {
  const arrival = r.door === "inside" ? "arrived inside another message" : `came through the ${r.door} door`;
  return `"${r.text}" ${arrival}, to the ${BENCHES.find((b) => b.y === r.to)?.name} bench.`;
}).join(" ");
