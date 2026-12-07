import type { ReactNode } from "react";
import { parseLatex, latexToPlainText, type LatexNode } from "./latex-math";

/* ------------------------------------------------------------------ */
/* Renderer                                                            */
/* ------------------------------------------------------------------ */

const MATH_FONT = "Georgia, 'Times New Roman', serif";

/** Multi-letter runs are words/functions (upright); 1–2 letter runs are variables (italic). */
function renderTextRun(s: string, keyPrefix: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const runs = s.match(/[A-Za-z]+|[^A-Za-z]+/g) ?? [];
  runs.forEach((run, j) => {
    const key = `${keyPrefix}-${j}`;
    if (/^[A-Za-z]+$/.test(run) && run.length <= 2) {
      parts.push(
        <span key={key} style={{ fontStyle: "italic" }}>
          {run}
        </span>,
      );
    } else {
      parts.push(<span key={key}>{run}</span>);
    }
  });
  return parts;
}

function renderNodes(nodes: LatexNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${keyPrefix}-${i}`;
    switch (n.t) {
      case "text":
        return <span key={key}>{renderTextRun(n.s, key)}</span>;
      case "group":
        return <span key={key}>{renderNodes(n.children, key)}</span>;
      case "upright":
        return (
          <span key={key} style={{ fontStyle: "normal" }}>
            {renderNodes(n.children, key)}
          </span>
        );
      case "frac":
        return (
          <span
            key={key}
            style={{
              display: "inline-flex",
              flexDirection: "column",
              alignItems: "center",
              verticalAlign: "middle",
              margin: "0 0.15em",
              fontSize: "0.82em",
              lineHeight: 1.15,
            }}
          >
            <span style={{ borderBottom: "1px solid currentColor", padding: "0 0.3em" }}>
              {renderNodes(n.num, `${key}n`)}
            </span>
            <span style={{ padding: "0 0.3em" }}>{renderNodes(n.den, `${key}d`)}</span>
          </span>
        );
      case "sqrt":
        return (
          <span key={key}>
            √
            <span style={{ borderTop: "1px solid currentColor", paddingTop: "0.05em" }}>
              {renderNodes(n.body, key)}
            </span>
          </span>
        );
      case "scripted": {
        const base = renderNodes(n.base, `${key}b`);
        if (n.bigOp && n.sub && n.sup) {
          // Big operator with both limits: stack them over/under.
          return (
            <span
              key={key}
              style={{
                display: "inline-flex",
                flexDirection: "column",
                alignItems: "center",
                verticalAlign: "middle",
                lineHeight: 1.05,
                margin: "0 0.1em",
              }}
            >
              <span style={{ fontSize: "0.68em" }}>{renderNodes(n.sup, `${key}p`)}</span>
              <span style={{ fontSize: "1.15em" }}>{base}</span>
              <span style={{ fontSize: "0.68em" }}>{renderNodes(n.sub, `${key}s`)}</span>
            </span>
          );
        }
        return (
          <span key={key}>
            {base}
            {n.sub && <sub style={{ fontSize: "0.68em" }}>{renderNodes(n.sub, `${key}s`)}</sub>}
            {n.sup && <sup style={{ fontSize: "0.68em" }}>{renderNodes(n.sup, `${key}p`)}</sup>}
          </span>
        );
      }
    }
  });
}

/**
 * A typeset formula. The visual rendering is aria-hidden; the span
 * itself carries role="math" and a plain-text aria-label so screen
 * readers get the formula read aloud, not spelled-out source.
 */
export function LatexMath({ latex }: { latex: string }) {
  return (
    <span
      role="math"
      aria-label={latexToPlainText(latex)}
      style={{ fontFamily: MATH_FONT, fontSize: "1.08rem", letterSpacing: "0.01em" }}
    >
      <span aria-hidden="true">{renderNodes(parseLatex(latex), "m")}</span>
    </span>
  );
}
