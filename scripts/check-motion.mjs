#!/usr/bin/env node
/**
 * check-motion.mjs — GenAI Quest panel R2 (Sound & Motion Finding 1).
 *
 * The CI grep gate for the motion vocabulary: fails if any source
 * under src/labs/** or src/components/** animates a layout property
 * (width/left/top/margin/…) or uses the banned `ease-out` easing.
 * Motion in labs is transform/opacity only, and the sampling sweep
 * is the Honest Draw — `linear`, 180 ms, on a transform (M1-18).
 *
 * Usage: node scripts/check-motion.mjs
 * (package.json wiring, for Builder A / orchestrator:
 *   "check-motion": "node scripts/check-motion.mjs")
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MOTION_SCAN_DIRS, listMotionFiles, scanMotionSource } from "./lib/motion-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

let files = [];
try {
  for (const dir of MOTION_SCAN_DIRS) files.push(...listMotionFiles(ROOT, dir));
} catch (e) {
  console.error(`check-motion: FAILED to run — ${e.message}`);
  process.exit(2);
}

const findings = [];
for (const rel of files) {
  findings.push(...scanMotionSource(readFileSync(join(ROOT, rel), "utf8"), rel));
}

for (const f of findings) {
  console.error(`FAIL  ${f.file}:${f.line} → ${f.rule}: ${f.message}`);
}
if (findings.length > 0) {
  console.error(`check-motion: ${findings.length} motion violation(s) in ${files.length} scanned file(s)`);
  process.exit(1);
}
console.log(`check-motion: OK — ${files.length} file(s) scanned under ${MOTION_SCAN_DIRS.join(", ")}, no layout-property animation, no ease-out.`);
