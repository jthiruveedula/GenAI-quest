#!/usr/bin/env node
/**
 * check-contrast.mjs — GenAI Quest panel M1-3 (contrast as code).
 *
 * Enumerates every token-permitted foreground/background pair from
 * src/styles/tokens.css, computes WCAG 2.1 ratios, writes the generated
 * pair matrix to scripts/out/contrast-matrix.md (paste into
 * design-system.md §4.3 — that section is generated, never hand-edited),
 * and exits non-zero if any text pair is < 4.5:1 or any large-UI pair
 * is < 3:1.
 *
 * Usage: node scripts/check-contrast.mjs
 * (package.json wiring, for Builder A / orchestrator:
 *   "check-contrast": "node scripts/check-contrast.mjs")
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildMatrixMarkdown, enumeratePairs, parseTokens } from "./lib/contrast-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TOKENS = join(ROOT, "src", "styles", "tokens.css");
const OUT = join(ROOT, "scripts", "out", "contrast-matrix.md");

let pairs;
try {
  pairs = enumeratePairs(parseTokens(readFileSync(TOKENS, "utf8")));
} catch (e) {
  console.error(`check-contrast: FAILED to run — ${e.message}`);
  process.exit(2);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, buildMatrixMarkdown(pairs));

const failures = pairs.filter((p) => p.kind !== "exempt" && p.ratio < p.min);
for (const p of pairs) {
  const mark = p.kind === "exempt" ? "INFO " : p.ratio >= p.min ? "PASS " : "FAIL ";
  console.log(`${mark} ${p.theme}  ${p.fg} ${p.fgValue} on ${p.bg} ${p.bgValue}  ${p.ratio.toFixed(2)}:1 (min ${p.min || "—"})`);
}
if (failures.length > 0) {
  console.error(`check-contrast: ${failures.length} pair(s) below their WCAG minimum — see scripts/out/contrast-matrix.md`);
  process.exit(1);
}
console.log(`check-contrast: OK — ${pairs.length} pairs enumerated, all permitted pairs pass. Matrix: scripts/out/contrast-matrix.md`);
