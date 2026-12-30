import { delay, r2 } from "./figureKit";

const JACK_Y = 170;
const QUERY_X = 232;

type Role = "key" | "strong" | "query" | "masked";

/*
 * The sentence plugged into the board, one jack per token. The query
 * token can reach only itself and earlier tokens (the causal mask), so
 * the token after it shows a dashed, masked jack that no cord reaches.
 */
const JACKS: { x: number; word: string; sub: string; role: Role }[] = [
  { x: 40, word: "The", sub: "0.07", role: "key" },
  { x: 88, word: "cat", sub: "0.62", role: "strong" },
  { x: 136, word: "slept", sub: "0.14", role: "key" },
  { x: 184, word: "because", sub: "0.12", role: "key" },
  { x: QUERY_X, word: "it", sub: "query", role: "query" },
  { x: 280, word: "was", sub: "masked", role: "masked" },
];

/*
 * One cord per earlier token, stroke width 1 + 10 times its weight. Lift
 * is the arch height and grows faster than the cord span, so the cords
 * nest and never cross. The small remainder of the weight sits on the
 * query token itself and is implied rather than drawn. The heavy cord
 * comes last so it lies on top where the cords leave the query jack.
 */
const CORDS = [
  { to: 40, weight: 0.07, lift: 116, at: 600 },
  { to: 184, weight: 0.12, lift: 18, at: 360 },
  { to: 136, weight: 0.14, lift: 44, at: 440 },
  { to: 88, weight: 0.62, lift: 80, at: 520 },
];

function cordPath(to: number, lift: number): string {
  return `M${QUERY_X} ${JACK_Y} Q${(QUERY_X + to) / 2} ${JACK_Y - 2 * lift} ${to} ${JACK_Y}`;
}

/** A board tab with rounded top corners, open into the panel below. */
function tabPath(x: number): string {
  return `M${x} 30 V11 Q${x} 8 ${x + 3} 8 H${x + 63} Q${x + 66} 8 ${x + 66} 11 V30 Z`;
}

function wordInk(role: Role): string {
  if (role === "query") return "var(--accent)";
  if (role === "masked") return "var(--ink-muted)";
  return "var(--ink)";
}

/**
 * The Switchboard: one board is one attention head. Cords run from the
 * query token to every earlier token and their width is the attention
 * weight; the other tabs are the other heads, each a board of its own.
 */
export function Switchboard() {
  return (
    <svg viewBox="0 0 320 252" className="gq-figure-art" aria-hidden="true" focusable="false">
      <g className="gq-fig-fade">
        <rect x={8} y={30} width={304} height={182} rx={6} fill="var(--surface)" stroke="var(--border)" />
        <path d={tabPath(16)} fill="var(--accent)" />
        <path d={tabPath(86)} fill="var(--surface)" stroke="var(--border)" />
        <path d={tabPath(156)} fill="var(--surface)" stroke="var(--border)" />
        <g fontSize={10} letterSpacing={1} textAnchor="middle">
          <text x={49} y={23} fill="var(--bg)">
            HEAD 1
          </text>
          <text x={119} y={23} fill="var(--ink-muted)">
            HEAD 2
          </text>
          <text x={189} y={23} fill="var(--ink-muted)">
            HEAD 3
          </text>
        </g>
      </g>

      <g fill="none">
        {CORDS.map((c) => (
          <path
            key={c.to}
            d={cordPath(c.to, c.lift)}
            stroke={c.weight > 0.5 ? "var(--accent)" : "var(--ink-muted)"}
            strokeWidth={r2(1 + 10 * c.weight)}
            pathLength={100}
            className="gq-fig-draw"
            style={delay(c.at)}
          />
        ))}
      </g>

      {JACKS.map((j, i) => (
        <circle
          key={j.word}
          cx={j.x}
          cy={JACK_Y}
          r={6}
          fill={j.role === "query" ? "var(--accent)" : "var(--bg)"}
          stroke={j.role === "query" ? "var(--accent)" : "var(--ink-muted)"}
          strokeWidth={1.5}
          strokeDasharray={j.role === "masked" ? "2 2" : undefined}
          className="gq-fig-pop"
          style={delay(120 + 40 * i)}
        />
      ))}

      <g className="gq-fig-fade" style={delay(160)} textAnchor="middle">
        {JACKS.map((j) => (
          <text key={j.word} x={j.x} y={188} fontSize={11} fill={wordInk(j.role)}>
            {j.word}
          </text>
        ))}
        {JACKS.filter((j) => j.role === "query" || j.role === "masked").map((j) => (
          <text
            key={`${j.word}-role`}
            x={j.x}
            y={202}
            fontSize={10}
            fill={j.role === "query" ? "var(--accent)" : "var(--ink-muted)"}
          >
            {j.sub}
          </text>
        ))}
      </g>

      <g className="gq-fig-fade" style={delay(700)} textAnchor="middle" fontSize={10}>
        {JACKS.filter((j) => j.role === "key" || j.role === "strong").map((j) => (
          <text key={j.word} x={j.x} y={202} fill={j.role === "strong" ? "var(--accent)" : "var(--ink-muted)"}>
            {j.sub}
          </text>
        ))}
      </g>

      <text
        x={160}
        y={228}
        fontSize={10}
        textAnchor="middle"
        fill="var(--ink-muted)"
        className="gq-fig-fade"
        style={delay(760)}
      >
        cord width = attention weight · example values
      </text>
      <text x={160} y={242} fontSize={10} textAnchor="middle" fill="var(--ink-muted)" className="gq-fig-fade" style={delay(800)}>
        the other 0.05 stays on “it” itself
      </text>
    </svg>
  );
}

Switchboard.reading = `Example values. Head 1 of 3. Attention weights from the query token it: ${JACKS.filter((j) => j.role === "key" || j.role === "strong")
  .map((j) => `${j.word} ${j.sub}`)
  .join(", ")}. The other 0.05 stays on it itself. The later word, 'was', is masked.`;
