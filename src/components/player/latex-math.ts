/**
 * Lightweight LaTeX typesetting for formula blocks (v1.0.1 fix —
 * live validation found lesson formulae rendering as raw backslash
 * source, e.g. `P(x_1 \dots x_T) = \prod ...`).
 *
 * No runtime dependency: KaTeX/MathJax would cost a large slice of
 * the 200 KB gz entry budget to typeset the small formula subset the
 * content actually uses. This module parses that subset — scripts,
 * \frac, \sqrt, big operators with limits, \mathrm, Greek letters and
 * the standard symbol commands — into a tiny AST and renders it as
 * styled text (serif, math-italic variables, real sub/superscripts,
 * stacked fractions and operator limits). Anything outside the subset
 * degrades to readable text: an unknown command renders as its name
 * without the backslash, never as raw source.
 */


/* ------------------------------------------------------------------ */
/* AST                                                                 */
/* ------------------------------------------------------------------ */

export type LatexNode =
  | { t: "text"; s: string }
  | { t: "group"; children: LatexNode[] }
  | { t: "upright"; children: LatexNode[] }
  | { t: "frac"; num: LatexNode[]; den: LatexNode[] }
  | { t: "sqrt"; body: LatexNode[] }
  | { t: "scripted"; base: LatexNode[]; sub?: LatexNode[]; sup?: LatexNode[]; bigOp?: boolean };

const SYMBOLS: Record<string, string> = {
  prod: "∏", sum: "∑", int: "∫",
  dots: "…", ldots: "…", cdots: "⋯", mid: "∣", times: "×", cdot: "·",
  div: "÷", pm: "±", mp: "∓", approx: "≈", leq: "≤", geq: "≥", neq: "≠",
  equiv: "≡", sim: "∼", propto: "∝", infty: "∞", partial: "∂", nabla: "∇",
  in: "∈", notin: "∉", subset: "⊂", supset: "⊃", cup: "∪", cap: "∩",
  to: "→", rightarrow: "→", leftarrow: "←", mapsto: "↦",
  top: "⊤", bot: "⊥", langle: "⟨", rangle: "⟩",
  lceil: "⌈", rceil: "⌉", lfloor: "⌊", rfloor: "⌋",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε",
  zeta: "ζ", eta: "η", theta: "θ", vartheta: "θ", iota: "ι", kappa: "κ",
  lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ",
  tau: "τ", upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π",
  Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  ell: "ℓ", prime: "′", forall: "∀", exists: "∃", emptyset: "∅",
};

/** Commands that name functions/operators and print upright. */
const WORD_COMMANDS = new Set([
  "log", "exp", "ln", "sin", "cos", "tan", "lim", "min", "max", "sup",
  "inf", "det", "arg", "dim", "ker", "deg", "gcd", "softmax",
]);

/* ------------------------------------------------------------------ */
/* Parser (recursive descent over the source string)                   */
/* ------------------------------------------------------------------ */

class Parser {
  private i = 0;
  private readonly src: string;
  constructor(src: string) {
    this.src = src;
  }

  parse(): LatexNode[] {
    return this.parseSeq(false);
  }

  private peek(): string {
    return this.src[this.i] ?? "";
  }

  /** Parse a sequence of nodes; when `inGroup`, stop at the closing brace. */
  private parseSeq(inGroup: boolean): LatexNode[] {
    const nodes: LatexNode[] = [];
    let text = "";
    const flush = () => {
      if (text) {
        nodes.push({ t: "text", s: text });
        text = "";
      }
    };
    const attachScript = (kind: "sub" | "sup") => {
      flush();
      const arg = this.parseAtom();
      let prev = nodes[nodes.length - 1];
      // A script binds to the LAST character of a text run, not the
      // whole run: in "P(x_1" the run is "P(x" but only "x" takes
      // the subscript. Split the run so the base is one character.
      if (prev && prev.t === "text" && prev.s.length > 1) {
        const last = prev.s[prev.s.length - 1];
        nodes[nodes.length - 1] = { t: "text", s: prev.s.slice(0, -1) };
        nodes.push({ t: "text", s: last });
        prev = nodes[nodes.length - 1];
      }
      if (prev && prev.t === "scripted") {
        prev[kind] = arg;
      } else if (prev) {
        const scripted: LatexNode = {
          t: "scripted",
          base: [prev],
          bigOp: prev.t === "text" && prev.s.length === 1 && "∏∑∫".includes(prev.s),
        };
        scripted[kind] = arg;
        nodes[nodes.length - 1] = scripted;
      } else {
        // A script with nothing before it: keep the argument as text.
        nodes.push(...arg);
      }
    };
    while (this.i < this.src.length) {
      const ch = this.src[this.i];
      if (ch === "}") {
        if (inGroup) this.i++;
        break;
      }
      if (ch === "{") {
        flush();
        this.i++;
        nodes.push({ t: "group", children: this.parseSeq(true) });
        continue;
      }
      if (ch === "^") {
        this.i++;
        attachScript("sup");
        continue;
      }
      if (ch === "_") {
        this.i++;
        attachScript("sub");
        continue;
      }
      if (ch === "\\") {
        flush();
        nodes.push(...this.parseCommand());
        continue;
      }
      if (ch === "~") {
        text += " ";
        this.i++;
        continue;
      }
      text += ch;
      this.i++;
    }
    flush();
    return nodes;
  }

  /** Parse one argument: a {group}, a command, or a single character. */
  private parseAtom(): LatexNode[] {
    const ch = this.peek();
    if (ch === "{") {
      this.i++;
      return this.parseSeq(true);
    }
    if (ch === "\\") return this.parseCommand();
    if (ch) {
      this.i++;
      return [{ t: "text", s: ch }];
    }
    return [];
  }

  /** Parse a backslash command (the backslash is at the cursor). */
  private parseCommand(): LatexNode[] {
    this.i++; // consume backslash
    const ch = this.peek();
    if (/[a-zA-Z]/.test(ch)) {
      let name = "";
      while (this.i < this.src.length && /[a-zA-Z]/.test(this.src[this.i])) {
        name += this.src[this.i];
        this.i++;
      }
      // NB: TeX swallows one space after a command word; this content
      // is authored with natural spaces ("x_1 \dots x_T"), so the
      // space is kept — the author wrote what they meant to show.
      if (name === "frac" || name === "dfrac" || name === "tfrac") {
        const num = this.parseAtom();
        const den = this.parseAtom();
        return [{ t: "frac", num, den }];
      }
      if (name === "sqrt") {
        return [{ t: "sqrt", body: this.parseAtom() }];
      }
      if (name === "mathrm" || name === "mathbf" || name === "mathit" ||
          name === "text" || name === "mathbb" || name === "mathcal") {
        return [{ t: "upright", children: this.parseAtom() }];
      }
      if (name === "left" || name === "right") {
        // Emit the delimiter itself, at ordinary size.
        const d = this.peek();
        if (d === "\\") return this.parseCommand();
        if (d && d !== ".") {
          this.i++;
          return [{ t: "text", s: d }];
        }
        this.i++; // "\left." — an invisible delimiter
        return [];
      }
      if (name === "limits" || name === "nolimits") return [];
      if (SYMBOLS[name]) return [{ t: "text", s: SYMBOLS[name] }];
      if (WORD_COMMANDS.has(name)) return [{ t: "upright", children: [{ t: "text", s: name }] }];
      // Unknown command: show its name upright — never the raw source.
      return [{ t: "upright", children: [{ t: "text", s: name }] }];
    }
    // Single-character command: spacing and escapes.
    this.i++;
    switch (ch) {
      case "!": return []; // negative thin space — nothing to show
      case ",": case ";": case ":": return [{ t: "text", s: " " }];
      case " ": return [{ t: "text", s: " " }];
      case "|": return [{ t: "text", s: "‖" }];
      default: return [{ t: "text", s: ch }]; // \{ \} \% \_ \$ …
    }
  }
}

export function parseLatex(src: string): LatexNode[] {
  return new Parser(src).parse();
}

/* ------------------------------------------------------------------ */
/* Plain-text reading (for aria-labels and text assertions)            */
/* ------------------------------------------------------------------ */

export function latexToPlainText(src: string): string {
  const walk = (nodes: LatexNode[]): string =>
    nodes
      .map((n) => {
        switch (n.t) {
          case "text": return n.s;
          case "group": case "upright": return walk(n.children);
          case "frac": return `${walk(n.num)}/${walk(n.den)}`;
          case "sqrt": return `√(${walk(n.body)})`;
          case "scripted": {
            const base = walk(n.base);
            const sub = n.sub ? walk(n.sub) : "";
            const sup = n.sup ? walk(n.sup) : "";
            if (n.bigOp && sub && sup) return `${base}(${sub} to ${sup})`;
            return `${base}${sub}${sup ? `^${sup}` : ""}`;
          }
        }
      })
      .join("");
  return walk(parseLatex(src)).replace(/\s+/g, " ").trim();
}

