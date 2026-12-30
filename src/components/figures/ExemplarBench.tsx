import { arrowHead, delay } from "./figureKit";

/* Three worked tickets pinned above the bench, each with its label. */
const CARDS = [
  { cx: 56, ticket: "money back?", label: "refund", strong: true, at: 100 },
  { cx: 160, ticket: "too small", label: "sizing", strong: false, at: 180 },
  { cx: 264, ticket: "parcel late", label: "delivery", strong: false, at: 260 },
];

/* The matching exemplar pulls hardest on the answer for the new ticket. */
const LINKS = [
  { d: "M56 86 C56 116 128 112 134 138", head: arrowHead(128, 112, 134, 138), strong: true, at: 380 },
  { d: "M160 86 V138", head: arrowHead(160, 86, 160, 138), strong: false, at: 420 },
  { d: "M264 86 C264 116 192 112 186 138", head: arrowHead(192, 112, 186, 138), strong: false, at: 460 },
];

/**
 * The Exemplar Bench: worked examples pinned above a held-out ticket
 * steer the label it gets, while the bar at the bottom shows the
 * weights stay locked; only the prompt changed.
 */
export function ExemplarBench() {
  return (
    <svg viewBox="0 0 320 256" className="gq-figure-art" aria-hidden="true" focusable="false">
      <text
        x={160}
        y={18}
        fontSize={10}
        letterSpacing={1.5}
        textAnchor="middle"
        fill="var(--ink-muted)"
        className="gq-fig-fade"
      >
        PINNED EXEMPLARS
      </text>

      {CARDS.map((c) => (
        <g key={c.label} className="gq-fig-drop" style={delay(c.at)}>
          <rect x={c.cx - 48} y={30} width={96} height={54} rx={4} fill="var(--surface)" stroke="var(--border)" />
          <circle cx={c.cx} cy={34} r={3.5} fill="var(--accent)" />
          <text x={c.cx} y={52} fontSize={11} textAnchor="middle" fill="var(--ink)">
            {c.ticket}
          </text>
          <rect
            x={c.cx - 28}
            y={62}
            width={56}
            height={16}
            rx={3}
            fill={c.strong ? "var(--accent)" : "none"}
            stroke={c.strong ? "none" : "var(--ink-muted)"}
          />
          <text x={c.cx} y={74} fontSize={10} textAnchor="middle" fill={c.strong ? "var(--bg)" : "var(--ink)"}>
            {c.label}
          </text>
        </g>
      ))}

      {LINKS.map((l) => (
        <path
          key={l.at}
          d={l.d}
          fill="none"
          stroke={l.strong ? "var(--accent)" : "var(--ink-muted)"}
          strokeWidth={l.strong ? 2 : 1.25}
          pathLength={100}
          className="gq-fig-draw"
          style={delay(l.at)}
        />
      ))}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" className="gq-fig-fade" style={delay(880)}>
        {LINKS.map((l) => (
          <polyline
            key={l.at}
            points={l.head}
            stroke={l.strong ? "var(--accent)" : "var(--ink-muted)"}
            strokeWidth={l.strong ? 2 : 1.25}
          />
        ))}
      </g>

      <g className="gq-fig-fade" style={delay(600)}>
        <rect x={92} y={140} width={136} height={64} rx={4} fill="var(--surface)" stroke="var(--accent)" strokeWidth={1.5} />
        <text x={160} y={155} fontSize={10} letterSpacing={1} textAnchor="middle" fill="var(--ink-muted)">
          NEW TICKET
        </text>
        <text x={160} y={173} fontSize={11} textAnchor="middle" fill="var(--ink)">
          please refund me
        </text>
      </g>
      <g className="gq-fig-pop" style={delay(960)}>
        <rect x={132} y={180} width={56} height={16} rx={3} fill="var(--accent)" />
        <text x={160} y={192} fontSize={10} textAnchor="middle" fill="var(--bg)">
          refund
        </text>
      </g>

      <g className="gq-fig-fade" style={delay(1040)} fill="none" stroke="var(--ink-muted)">
        <rect x={40} y={220} width={240} height={24} rx={4} stroke="var(--border)" />
        <rect x={86} y={229} width={12} height={9} rx={2} />
        <path d="M89 229 V226 a3 3 0 0 1 6 0 V229" />
        <text x={106} y={236} fontSize={10} letterSpacing={1.5} fill="var(--ink-muted)" stroke="none">
          WEIGHTS UNCHANGED
        </text>
      </g>
    </svg>
  );
}

ExemplarBench.reading = `Pinned exemplars: ${CARDS.map((c) => `"${c.ticket}" labelled ${c.label}`).join("; ")}. The new ticket "please refund me" is labelled refund. Weights unchanged.`;
