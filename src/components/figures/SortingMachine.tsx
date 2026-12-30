import { arrowHead, delay, r2 } from "./figureKit";

/* Solid stretches of the plate; the gaps between them are the learned slots. */
const PLATE = [
  [16, 45],
  [119, 199],
  [247, 251],
  [283, 304],
] as const;

/* Token boundaries under the sentence, measured in 6.6px mono glyphs. */
const SENTENCE = "Counting tokens is not counting words.";
const SENTENCE_X = 34.6;
const GLYPH = 6.6;
const TOKENS = ["Count", "ing", " tokens", " is", " not", " counting", " words", "."];
const SPANS = TOKENS.map((t, i) => {
  const from = SENTENCE_X + TOKENS.slice(0, i).join("").length * GLYPH;
  return { i, from, to: from + t.length * GLYPH };
});

function Chip({ x, y, w, text, stroke }: { x: number; y: number; w: number; text: string; stroke: string }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={22} rx={4} fill="var(--surface)" stroke={stroke} />
      <text
        x={x + w / 2}
        y={y + 15}
        fontSize={12}
        textAnchor="middle"
        fill="var(--ink)"
        textLength={r2(text.length * 7.2)}
        lengthAdjust="spacing"
      >
        {text}
      </text>
    </>
  );
}

/**
 * The Sorting Machine: the plate slots are sized by the learned merges.
 * In GPT-2 a word with its leading space (drawn as ␣) is often one token:
 * "␣counting" falls through one wide slot. "Counting" at the start of a
 * text is cut and falls through two smaller slots. Below, a sentence is
 * underlined token by token.
 */
export function SortingMachine() {
  return (
    <svg viewBox="0 0 320 240" className="gq-figure-art" aria-hidden="true" focusable="false">
      <g className="gq-fig-fade">
        <text x={160} y={18} fontSize={10} letterSpacing={1.5} textAnchor="middle" fill="var(--ink-muted)">
          SLOT WIDTH = LEARNED MERGE
        </text>
        <text x={82} y={40} fontSize={10} letterSpacing={1} textAnchor="middle" fill="var(--ink-muted)">
          AFTER A SPACE
        </text>
        <text x={238} y={40} fontSize={10} letterSpacing={1} textAnchor="middle" fill="var(--ink-muted)">
          AT TEXT START
        </text>
        <Chip x={45} y={50} w={74} text="␣counting" stroke="var(--border)" />
        <Chip x={201} y={50} w={74} text="Counting" stroke="var(--border)" />
        <path d="M245.2 50 V72" stroke="var(--accent)" strokeWidth={1.25} strokeDasharray="2 2" />
      </g>

      <g className="gq-fig-fade" style={delay(120)}>
        {PLATE.map(([a, b]) => (
          <rect key={a} x={a} y={100} width={b - a} height={12} rx={2} fill="var(--ink)" fillOpacity={0.22} stroke="var(--border)" />
        ))}
      </g>

      <g fill="none" stroke="var(--ink-muted)" strokeWidth={1.25}>
        <path d="M82 76 V96" pathLength={100} className="gq-fig-draw" style={delay(200)} />
        <path d="M227.2 76 L223 95" pathLength={100} className="gq-fig-draw" style={delay(240)} />
        <path d="M256 76 L267 95" pathLength={100} className="gq-fig-draw" style={delay(280)} />
        <g className="gq-fig-fade" style={delay(640)} strokeLinecap="round" strokeLinejoin="round">
          <polyline points={arrowHead(82, 76, 82, 96)} />
          <polyline points={arrowHead(227.2, 76, 223, 95)} />
          <polyline points={arrowHead(256, 76, 267, 95)} />
        </g>
      </g>

      <g className="gq-fig-drop" style={delay(360)}>
        <Chip x={45} y={124} w={74} text="␣counting" stroke="var(--accent)" />
      </g>
      <g className="gq-fig-drop" style={delay(440)}>
        <Chip x={199} y={124} w={48} text="Count" stroke="var(--accent)" />
      </g>
      <g className="gq-fig-drop" style={delay(520)}>
        <Chip x={251} y={124} w={32} text="ing" stroke="var(--accent)" />
      </g>

      <g className="gq-fig-fade" style={delay(600)} fontSize={11} textAnchor="middle" fill="var(--ink-muted)">
        <text x={82} y={162}>1 token</text>
        <text x={241} y={162}>2 tokens</text>
      </g>

      <g className="gq-fig-fade" style={delay(680)}>
        <path d="M16 176 H304" stroke="var(--border)" />
        <text
          x={SENTENCE_X}
          y={198}
          fontSize={11}
          fill="var(--ink)"
          textLength={r2(SENTENCE.length * GLYPH)}
          lengthAdjust="spacing"
        >
          {SENTENCE}
        </text>
      </g>
      <g fill="none" strokeWidth={2}>
        {SPANS.map((s) => (
          <path
            key={s.i}
            d={`M${r2(s.from + 1)} 204 H${r2(s.to - 1)}`}
            stroke={s.i % 2 === 0 ? "var(--accent)" : "var(--ink-muted)"}
            pathLength={100}
            className="gq-fig-draw"
            style={delay(740 + s.i * 40)}
          />
        ))}
      </g>

      <text x={160} y={226} fontSize={11} textAnchor="middle" fill="var(--ink-muted)" className="gq-fig-fade" style={delay(1100)}>
        6 words · <tspan fill="var(--accent)">8 tokens</tspan>
      </text>
    </svg>
  );
}

SortingMachine.reading = `After a space, counting (space included) is 1 GPT-2 token. At the start of a text, Counting is 2 tokens: Count and ing. "${SENTENCE}" is 6 words and ${TOKENS.length} tokens: ${TOKENS.map((t) => t.trim()).join(" | ")}`;
