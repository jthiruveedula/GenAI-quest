/**
 * Contrast core — panel M1-3 (contrast as code).
 *
 * Parses the design tokens T7 encoded in src/styles/tokens.css, enumerates
 * every token-permitted foreground/background pair, and computes WCAG 2.1
 * contrast ratios with the standard relative-luminance formula.
 *
 * Pair policy (design-system §4.2/§4.3):
 *  - Text pairs must be >= 4.5:1; large-UI pairs >= 3:1. Any failure is a
 *    build failure (scripts/check-contrast.mjs exits non-zero).
 *  - World fills are used in exactly two permitted senses: the bright
 *    (dark-theme) accent value as a fill behind NEUTRAL INK text, and the
 *    accent-ink (light) value as a fill behind WHITE text. White on a
 *    bright fill is forbidden by the design rules, so it is not a
 *    permitted pair and is not enumerated.
 *  - `--border` is an alpha colour and contour/locked-dash lines are
 *    decorative per §4.3: composited and reported for information only.
 *  - Machine facing tones are not yet CSS tokens (they live in the cast
 *    sheet, M1-T9a); when they are tokenised as --facing-* they should be
 *    added to the large-UI enumeration here.
 */

const WORLD_ACCENTS = ["--accent-w1", "--accent-w2", "--accent-w3", "--accent-w4", "--accent-w5", "--accent-w6"];

/** Extract `--token: value` declarations from one CSS block body. */
function declarations(block) {
  const out = new Map();
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m;
  while ((m = re.exec(block)) !== null) out.set(m[1], m[2].trim());
  return out;
}

function blockBody(css, selectorRe) {
  const m = selectorRe.exec(css);
  if (!m) return "";
  const start = css.indexOf("{", m.index);
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") {
      depth--;
      if (depth === 0) return css.slice(start + 1, i);
    }
  }
  return "";
}

/**
 * Parse tokens.css into per-theme token maps. Dark inherits any token it
 * does not redefine (exactly how the cascade resolves it).
 */
export function parseTokens(css) {
  const light = declarations(blockBody(css, /(^|\n)\s*:root\s*\{/));
  /* The dark theme and [data-scene] share one rule (selector list), so
   * the dark block is located by its leading selector. */
  const darkOwn = declarations(blockBody(css, /\[data-theme="dark"\]\s*,\s*\[data-scene\]\s*\{/));
  const dark = new Map([...light, ...darkOwn]);
  /* Resolve var(--x) references against the same map (one level deep
   * chains are enough; loop for safety) so aliases like
   * --bg: var(--scene-bg) become real hex values. */
  const resolve = (map) => {
    for (let pass = 0; pass < 4; pass++) {
      for (const [k, v] of map) {
        const r = v.replace(/var\(\s*(--[a-z0-9-]+)\s*\)/gi, (m, n) => map.get(n) ?? m);
        if (r !== v) map.set(k, r);
      }
    }
  };
  resolve(light);
  resolve(dark);
  return { light, dark };
}

export function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function luminance({ r, g, b }) {
  const f = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** WCAG 2.1 contrast ratio between two #rrggbb colours (order-free). */
export function contrastRatio(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return NaN;
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Composite an `rgb(r g b / a)` colour over a hex background -> hex. */
export function compositeOver(rgbDecl, bgHex) {
  const m = /rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\s*\)/i.exec(rgbDecl ?? "");
  const bg = hexToRgb(bgHex);
  if (!m || !bg) return null;
  const a = Number(m[4]);
  const mix = (fg, b) => Math.round(a * fg + (1 - a) * b);
  const to = (v) => v.toString(16).padStart(2, "0");
  return `#${to(mix(Number(m[1]), bg.r))}${to(mix(Number(m[2]), bg.g))}${to(mix(Number(m[3]), bg.b))}`;
}

/**
 * Enumerate the permitted pair matrix.
 * @returns {Array<{theme:string, fg:string, fgValue:string, bg:string, bgValue:string, ratio:number, min:number, kind:"text"|"large-ui"|"exempt"}>}
 */
export function enumeratePairs({ light, dark }) {
  const pairs = [];
  const themes = [
    ["light", light],
    ["dark", dark],
  ];
  const push = (theme, fg, fgValue, bg, bgValue, min, kind) => {
    if (!fgValue || !bgValue || !hexToRgb(fgValue) || !hexToRgb(bgValue)) return;
    pairs.push({ theme, fg, fgValue, bg, bgValue, ratio: contrastRatio(fgValue, bgValue), min, kind });
  };

  for (const [theme, tokens] of themes) {
    const get = (t) => tokens.get(t);
    for (const bgName of ["--bg", "--surface"]) {
      push(theme, "--ink", get("--ink"), bgName, get(bgName), 4.5, "text");
      push(theme, "--ink-muted", get("--ink-muted"), bgName, get(bgName), 4.5, "text");
      push(theme, "--brand", get("--brand"), bgName, get(bgName), 4.5, "text");
      push(theme, "--success", get("--success"), bgName, get(bgName), 4.5, "text");
      push(theme, "--danger", get("--danger"), bgName, get(bgName), 4.5, "text");
      for (const accent of WORLD_ACCENTS) {
        push(theme, accent, get(accent), bgName, get(bgName), 4.5, "text");
      }
      /* Border: alpha, decorative per §4.3 — composited, info only. */
      const borderHex = compositeOver(get("--border"), get(bgName));
      if (borderHex) {
        pairs.push({
          theme, fg: "--border (composited)", fgValue: borderHex, bg: bgName, bgValue: get(bgName),
          ratio: contrastRatio(borderHex, get(bgName)), min: 0, kind: "exempt",
        });
      }
    }
    push(theme, "--on-brand", get("--on-brand"), "--brand", get("--brand"), 4.5, "text");
    /* New shell tokens: --border-strong is a control edge (1.4.11, 3:1)
     * on every surface; --focus must be 3:1 on the page and surfaces, and
     * the focus ring's inner gap (--focus-gap = --bg) must be 3:1 against
     * a brand fill so the double ring reads on filled controls. */
    for (const bgName of ["--bg", "--surface", "--surface-muted"]) {
      push(theme, "--border-strong", get("--border-strong"), bgName, get(bgName), 3, "large-ui");
      push(theme, "--focus", get("--focus"), bgName, get(bgName), 3, "large-ui");
    }
    push(theme, "--focus-gap (--bg)", get("--bg"), "--brand fill", get("--brand"), 3, "large-ui");
    for (const fg of ["--ink", "--ink-muted"]) {
      push(theme, fg, get(fg), "--surface-muted", get("--surface-muted"), 4.5, "text");
    }
    /* XP gold is a material colour, identical in both themes, always with
     * the neutral ink (#191A24) as its text — never the theme's paper ink. */
    push(theme, "--ink (neutral, on XP)", light.get("--ink"), "--xp", get("--xp"), 4.5, "text");
  }

  /* World fills (theme-independent material pairs, §4.2/§4.3). */
  for (const accent of WORLD_ACCENTS) {
    push("fills", "--ink (neutral)", light.get("--ink"), `${accent} bright fill`, dark.get(accent), 4.5, "text");
    push("fills", "#FFFFFF (white)", "#ffffff", `${accent} ink fill`, light.get(accent), 4.5, "text");
  }
  push("fills", "#FFFFFF (white)", "#ffffff", "--brand fill", light.get("--brand"), 4.5, "text");

  /* Scene ("night chart", REBUILD Scope 1): a theme-independent lit set
   * that [data-scene] re-points the neutral tokens at. Its values live in
   * :root, so they are read from the light map, once. --scene-line is a
   * non-text stroke (route lines, dial ticks, plane axes): large-UI 3:1. */
  for (const bgName of ["--scene-bg", "--scene-panel"]) {
    const bg = light.get(bgName);
    for (const fg of ["--scene-ink", "--scene-muted", "--scene-lamp", "--scene-brand", "--scene-success", "--scene-danger", "--scene-w1", "--scene-w2", "--scene-w3", "--scene-w4", "--scene-w5", "--scene-w6"]) {
      push("scene", fg, light.get(fg), bgName, bg, 4.5, "text");
    }
    push("scene", "--scene-line", light.get("--scene-line"), bgName, bg, 3, "large-ui");
  }
  /* The colophon's emblems sit on the dark theme's muted band. */
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const fg = `--scene-w${n}`;
    push("scene", fg, light.get(fg), "--scene-panel-muted", light.get("--scene-panel-muted"), 3, "large-ui");
  }
  push("scene", "--on-lamp", light.get("--on-lamp"), "--scene-lamp", light.get("--scene-lamp"), 4.5, "text");
  push("scene", "#191A24 (scene --on-brand)", "#191a24", "--scene-brand", light.get("--scene-brand"), 4.5, "text");
  /* Figure plates (figures.css) are always night, so the --fig-* inks sit
   * on the dark ground in both themes. The --fig-* tokens live in :root
   * only; the ground is the dark --bg and --surface plus --fig-plate-lit,
   * the brightest point of the plate glow. Text inks need 4.5:1; marks
   * (strokes, dots) are large UI and need 3:1. */
  const plateGrounds = [
    ["--bg (night)", dark.get("--bg")],
    ["--surface (night)", dark.get("--surface")],
    ["--fig-plate-lit", light.get("--fig-plate-lit")],
  ];
  for (const [bgName, bgValue] of plateGrounds) {
    for (const ink of ["--fig-mist", "--fig-lavender", "--fig-violet"]) {
      push("figure plate", ink, light.get(ink), bgName, bgValue, 4.5, "text");
    }
    for (const mark of ["--fig-accent", "--fig-purple"]) {
      push("figure plate", mark, light.get(mark), bgName, bgValue, 3, "large-ui");
    }
  }
  /* Plate fills in their permitted senses: --fig-purple and --fig-deep
   * behind night ink; --fig-mist to --fig-accent behind the night ground. */
  for (const fill of ["--fig-purple", "--fig-deep"]) {
    push("figure plate", "--ink (night)", dark.get("--ink"), `${fill} fill`, light.get(fill), 4.5, "text");
  }
  for (const fill of ["--fig-mist", "--fig-lavender", "--fig-violet", "--fig-accent"]) {
    push("figure plate", "--bg (night)", dark.get("--bg"), `${fill} fill`, light.get(fill), 4.5, "text");
  }

  return pairs;
}

/** Render the pair matrix as a markdown table (design-system §4.3 shape). */
export function buildMatrixMarkdown(pairs, source = "src/styles/tokens.css") {
  const lines = [
    "<!-- GENERATED by scripts/check-contrast.mjs (panel M1-3) — do not hand-edit.",
    `     Source of truth: ${source}. Paste into design-system.md §4.3 on change. -->`,
    "",
    "| Theme | Foreground | Background | Ratio | Min | Verdict |",
    "|---|---|---|---|---|---|",
  ];
  for (const p of pairs) {
    const verdict = p.kind === "exempt" ? "ℹ️ exempt (decorative)" : p.ratio >= p.min ? "✅ AA" : "❌ FAIL";
    lines.push(
      `| ${p.theme} | ${p.fg} \`${p.fgValue}\` | ${p.bg} \`${p.bgValue}\` | ${p.ratio.toFixed(2)}:1 | ${p.min ? `${p.min}:1` : "—"} | ${verdict} |`,
    );
  }
  lines.push(
    "",
    "Notes: world fills are enumerated in their two permitted senses only (bright fill behind neutral ink; accent-ink fill behind white). Machine facing tones are not yet CSS tokens (cast sheet, M1-T9a) — tokenise them as `--facing-*` and add a ≥3:1 large-UI enumeration before they carry state.",
  );
  return lines.join("\n") + "\n";
}
