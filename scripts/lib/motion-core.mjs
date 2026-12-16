/**
 * Motion gate core — GenAI Quest panel R2 (Sound & Motion Craft
 * Finding 1), shared by scripts/check-motion.mjs and the Vitest
 * wrapper in tests/unit/content/.
 *
 * Panel ruling M1-18, made enforceable: inside labs (and the
 * components that render them) motion may animate `transform` and
 * `opacity` ONLY. Animating a layout property (width, left, top,
 * margin, …) forces layout every frame on exactly the low-end
 * devices the motion budget protects — and `ease-out` is banned by
 * name ("the slot-machine lie": a decelerating sampling sweep
 * teaches that sampling is fate narrowing; the Honest Draw is
 * `linear`, 180 ms, on a transform).
 *
 * Three rules, all evaluated on comment-stripped source (comments
 * may NAME the banned values — src/labs/motion.ts documents them —
 * only code is gated):
 *   motion-ease-out           the literal easing `ease-out`/`easeOut`
 *   motion-layout-transition  a CSS transition (shorthand or
 *                             transition-property) naming a layout
 *                             property
 *   motion-layout-keyframes   WAAPI `.animate(` keyframes, or a
 *                             Motion `animate={{ … }}` prop, setting
 *                             a layout property
 *
 * Findings are { file, line, rule, message }.
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";

/* Whole src tree (labs, components/player, pages, features, anything new). */
export const MOTION_SCAN_DIRS = ["src"];
export const MOTION_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".css"];

/* Layout properties: animating any of these forces layout per frame. */
const LAYOUT_PROP = String.raw`(?:width|height|left|top|right|bottom|inset|margin\w*|padding\w*)`;
const LAYOUT_PROP_RE = new RegExp(String.raw`\b${LAYOUT_PROP}\b`);

/**
 * Replace comments with spaces (newlines preserved, so line numbers
 * survive) while leaving string/template contents untouched — easing
 * values live in strings, so strings are exactly what must be kept.
 */
export function stripComments(source) {
  let out = "";
  let i = 0;
  let state = "code"; // code | line | block | sq | dq | tpl
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1] ?? "";
    if (state === "code") {
      if (c === "/" && next === "/") { state = "line"; out += "  "; i += 2; continue; }
      if (c === "/" && next === "*") { state = "block"; out += "  "; i += 2; continue; }
      if (c === "'") state = "sq";
      else if (c === '"') state = "dq";
      else if (c === "`") state = "tpl";
      out += c; i += 1; continue;
    }
    if (state === "line") {
      if (c === "\n") { state = "code"; out += c; } else out += " ";
      i += 1; continue;
    }
    if (state === "block") {
      if (c === "*" && next === "/") { state = "code"; out += "  "; i += 2; continue; }
      out += c === "\n" ? "\n" : " ";
      i += 1; continue;
    }
    /* string states: copy verbatim, honour escapes */
    if (c === "\\") { out += c + next; i += 2; continue; }
    if ((state === "sq" && c === "'") || (state === "dq" && c === '"') || (state === "tpl" && c === "`")) {
      state = "code";
    }
    out += c; i += 1; continue;
  }
  return out;
}

function lineOf(source, index) {
  let line = 1;
  for (let i = 0; i < index; i++) if (source[i] === "\n") line++;
  return line;
}

/** Index just past the balanced close of the bracket opened at `openIdx`. */
function balancedEnd(source, openIdx, open, close) {
  let depth = 0;
  for (let i = openIdx; i < source.length; i++) {
    if (source[i] === open) depth++;
    else if (source[i] === close) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return source.length;
}

const finding = (file, line, rule, message) => ({ file, line, rule, message });

/** Scan one source file's text. Returns motion-gate findings. */
export function scanMotionSource(source, file) {
  const findings = [];
  const src = stripComments(source);

  /* Rule 1: ease-out is banned by name (M1-18). */
  for (const m of src.matchAll(/\bease-out\b|\beaseOut\b/g)) {
    findings.push(finding(file, lineOf(src, m.index), "motion-ease-out",
      "`ease-out` is banned in labs/components (M1-18: the slot-machine lie) — use the named vocabulary in src/labs/motion.ts (Settle / Trace / Honest Draw `linear`)"));
  }

  /* Rule 2: transitions may not name layout properties. */
  for (const m of src.matchAll(/\btransition(?:-property)?\s*[:=]\s*([^;}\n]+)/g)) {
    const value = m[1];
    const prop = value.match(LAYOUT_PROP_RE);
    if (prop) {
      findings.push(finding(file, lineOf(src, m.index), "motion-layout-transition",
        `transition animates layout property "${prop[0]}" — animate transform/opacity only (R2 Sound & Motion Finding 1); bars morph as scaleX/scaleY transforms`));
    }
  }

  /* Rule 3a: WAAPI keyframes may not set layout properties. */
  for (const m of src.matchAll(/\.animate\s*\(/g)) {
    const openIdx = m.index + m[0].length - 1;
    const span = src.slice(openIdx, balancedEnd(src, openIdx, "(", ")"));
    const propRe = new RegExp(String.raw`(?:^|[{,]\s*)(${LAYOUT_PROP})\s*:`, "g");
    for (const km of span.matchAll(propRe)) {
      findings.push(finding(file, lineOf(src, openIdx + km.index), "motion-layout-keyframes",
        `.animate() keyframes set layout property "${km[1]}" — the sampling sweep runs on transform: translateX with easing "linear", 180 ms (the Honest Draw, M1-18)`));
    }
  }

  /* Rule 3b: a Motion `animate={{ … }}` prop may not target layout properties. */
  for (const m of src.matchAll(/(?<![\w.])animate\s*=\s*\{/g)) {
    const openIdx = m.index + m[0].length - 1;
    const span = src.slice(openIdx, balancedEnd(src, openIdx, "{", "}"));
    const propRe = new RegExp(String.raw`(?:^|[{,]\s*)(${LAYOUT_PROP})\s*:`, "g");
    for (const km of span.matchAll(propRe)) {
      findings.push(finding(file, lineOf(src, openIdx + km.index), "motion-layout-keyframes",
        `Motion animate prop targets layout property "${km[1]}" — animate transform/opacity only (R2 Sound & Motion Finding 1)`));
    }
  }

  /* Rule 4: gsap tweens may animate transform/opacity only. */
  for (const m of src.matchAll(/\b(?:gsap|tl|timeline|\w*[tT]imeline)\s*\.\s*(?:to|from|fromTo|set)\s*\(/g)) {
    const openIdx = m.index + m[0].length - 1;
    const span = src.slice(openIdx, balancedEnd(src, openIdx, "(", ")"));
    const propRe = new RegExp(String.raw`(?:^|[{,]\s*)["']?(${LAYOUT_PROP})["']?\s*:`, "g");
    for (const km of span.matchAll(propRe)) {
      findings.push(finding(file, lineOf(src, openIdx + km.index), "motion-gsap-layout",
        `gsap tween animates layout property "${km[1]}" — gsap may tween transform/opacity only (x, y, scale, rotate, autoAlpha)`));
    }
  }

  /* Rule 5: convention — one engine per file. */
  if (/\bfrom\s+["']gsap(?:\/[^"']*)?["']|\brequire\(\s*["']gsap/.test(src) &&
      /\bfrom\s+["']motion\/react["']/.test(src)) {
    findings.push(finding(file, 1, "motion-dual-engine",
      "file imports both 'gsap' and 'motion/react' — one animation engine per file so no element is driven by both"));
  }

  return findings.sort((a, b) => a.line - b.line);
}

/** Recursively list scannable source files under `root`/dir. */
export function listMotionFiles(root, dir) {
  const out = [];
  let entries;
  try {
    entries = readdirSync(join(root, dir), { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...listMotionFiles(root, rel));
    else if (MOTION_EXTENSIONS.some((ext) => e.name.endsWith(ext))) out.push(rel);
  }
  return out.sort();
}
