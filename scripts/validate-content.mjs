#!/usr/bin/env node
/**
 * validate-content.mjs — GenAI Quest M1-T5 (architecture §5.4).
 *
 * Runs layer 1 (AJV schemas) + layer 2 (cross-file rules) over the real
 * content/ tree. Usage:
 *   node scripts/validate-content.mjs [--release]
 * --release (or GENAI_QUEST_RELEASE=1) makes the factCheck gate an error.
 * Exit code 0 = valid (warnings allowed), 1 = errors, 2 = tooling failure.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseRegisteredFigures, parseRegisteredLabs, validateAll } from "./lib/content-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "content");
const release = process.argv.includes("--release") || process.env.GENAI_QUEST_RELEASE === "1";

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function loadOptional(rel) {
  const p = join(CONTENT, rel);
  return existsSync(p) ? readJson(p) : null;
}

function loadLevels() {
  const worldsDir = join(CONTENT, "worlds");
  const out = [];
  if (!existsSync(worldsDir)) return out;
  for (const folder of readdirSync(worldsDir, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    const dir = join(worldsDir, folder.name);
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      const path = join(dir, name);
      out.push({ data: readJson(path), file: relative(ROOT, path), folder: folder.name });
    }
  }
  return out;
}

/**
 * The registered lab types, read from the real registry
 * (src/labs/registry.ts): parseRegisteredLabs extracts the top-level
 * keys of its REGISTRY table. (The previous implementation substring-
 * searched the whole file against a second hardcoded list — a merely
 * mentioned type passed, and a newly registered type missing from the
 * list false-failed. Code review M-3.) Returns null when the registry
 * is absent or unparseable, and the cross-file rule warns instead.
 */
function loadRegisteredLabs() {
  const p = join(ROOT, "src", "labs", "registry.ts");
  if (!existsSync(p)) return null;
  return parseRegisteredLabs(readFileSync(p, "utf8"));
}

/**
 * The figureIds registered in src/components/figures/registry.ts, or
 * null when the file is missing (figure blocks then warn
 * figure-registry-unavailable and their figureIds are not checked).
 */
function loadRegisteredFigures() {
  const p = join(ROOT, "src", "components", "figures", "registry.ts");
  if (!existsSync(p)) return null;
  return parseRegisteredFigures(readFileSync(p, "utf8"));
}

let result;
try {
  const levels = loadLevels();
  result = validateAll(
    {
      worlds: loadOptional("worlds.json"),
      prices: loadOptional("prices.json"),
      placement: loadOptional("placement.json"),
      levels,
    },
    { release, registeredLabs: loadRegisteredLabs(), knownFigures: loadRegisteredFigures() },
  );
  result.levelCount = levels.length;
} catch (e) {
  console.error(`validate-content: FAILED to run — ${e.message}`);
  process.exit(2);
}

for (const w of result.warnings) {
  console.warn(`WARN  ${w.file} → ${w.field} → ${w.rule}: ${w.message}`);
}
for (const e of result.errors) {
  console.error(`ERROR ${e.file} → ${e.field} → ${e.rule}: ${e.message}`);
}
if (result.errors.length > 0) {
  console.error(`validate-content: ${result.errors.length} error(s), ${result.warnings.length} warning(s) — content is INVALID`);
  process.exit(1);
}
console.log(
  `validate-content: OK — ${result.levelCount} level file(s) validated` +
    `${release ? " (release mode)" : ""}, ${result.warnings.length} warning(s)`,
);
