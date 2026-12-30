/**
 * Lightweight LaTeX typesetting (v1.0.1 defect 2): lesson formulae
 * must render as readable math, never as raw backslash source.
 * Covers the two World 1 formulae verbatim plus the construct subset
 * the renderer claims: scripts, stacked big-operator limits, \frac,
 * \sqrt, \mathrm, unknown-command degradation, and the plain-text
 * reading used for aria-labels.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LatexMath } from "../../../src/components/player/Latex";
import { latexToPlainText, parseLatex } from "../../../src/components/player/latex-math";

const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");
const textOf = (html: string): string => html.split(/<[^>]+>/).join("");

const W1_L1 = "P(x_1 \\dots x_T) = \\prod_{t=1}^{T} P(x_t \\mid x_{<t})";
const W1_L4 =
  "\\mathrm{Attention}(Q, K, V) = \\mathrm{softmax}\\!\\left(\\frac{QK^{\\top}}{\\sqrt{d_k}}\\right) V";

describe("LatexMath — the World 1 formulae", () => {
  it("typesets the chain rule: no backslash source survives", () => {
    const html = ssr(createElement(LatexMath, { latex: W1_L1 }));
    expect(html).not.toContain("\\");
    expect(html).not.toContain("prod");
    const text = textOf(html);
    expect(text).toContain("∏");
    expect(text).toContain("…");
    expect(text).toContain("∣");
    // Subscripts render as real <sub> elements.
    expect(html).toContain("<sub");
    expect(latexToPlainText(W1_L1)).toBe("P(x1 … xT) = ∏(t=1 to T) P(xt ∣ x<t)");
  });

  it("stacks the product's limits over and under the operator", () => {
    const nodes = parseLatex(W1_L1);
    const prod = nodes.find((n) => n.t === "scripted" && n.bigOp);
    expect(prod).toBeDefined();
    if (prod && prod.t === "scripted") {
      expect(prod.bigOp).toBe(true);
      expect(prod.sub).toBeDefined();
      expect(prod.sup).toBeDefined();
    }
  });

  it("typesets the attention formula: upright names, fraction, root", () => {
    const html = ssr(createElement(LatexMath, { latex: W1_L4 }));
    expect(html).not.toContain("\\");
    expect(html).not.toContain("frac");
    expect(html).not.toContain("sqrt");
    const text = textOf(html);
    expect(text).toContain("Attention");
    expect(text).toContain("softmax");
    expect(text).toContain("√");
    expect(text).toContain("⊤");
    // The fraction's numerator and denominator both render.
    expect(text).toContain("QK");
    expect(latexToPlainText(W1_L4)).toContain("QK^⊤/√(dk)");
  });

  it("exposes a plain-text reading via role=math + aria-label", () => {
    const html = ssr(createElement(LatexMath, { latex: W1_L1 }));
    expect(html).toContain('role="math"');
    expect(html).toContain('aria-label="P(x1 … xT) = ∏(t=1 to T) P(xt ∣ x&lt;t)"');
  });
});

describe("LatexMath — degradation and plain strings", () => {
  it("renders a plain string unchanged in text (P(a|b))", () => {
    const html = ssr(createElement(LatexMath, { latex: "P(a|b)" }));
    expect(textOf(html)).toBe("P(a|b)");
  });

  it("an unknown command renders as its name, never raw source", () => {
    const html = ssr(createElement(LatexMath, { latex: "a \\otimes b" }));
    expect(html).not.toContain("\\");
    expect(textOf(html)).toContain("otimes");
  });

  it("single-letter variables are italic, words stay upright", () => {
    const html = ssr(createElement(LatexMath, { latex: "cos(x) + y" }));
    expect(textOf(html)).toBe("cos(x) + y");
    // The single letters x and y get the italic treatment; "cos" does not.
    expect(html).toContain("font-style:italic");
  });
});
