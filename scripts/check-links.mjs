#!/usr/bin/env node
/**
 * check-links.mjs — GenAI Quest M1-T5 (architecture §4/§11).
 *
 * Collects every http(s) URL in content/** (goDeeper sources, prices
 * sourceUrl, placement) and checks:
 *   default (offline): URL parses, protocol is https, host is not
 *     localhost/private — deterministic, safe for CI on every run.
 *     LIMIT, stated plainly (code review M-3): offline mode CANNOT
 *     detect dead links; it verifies syntax and host shape only, and
 *     the run says so in its output.
 *   --online: additionally fetches each unique URL (8s timeout) and
 *     reports HTTP >= 400 or network failures as errors. Online mode
 *     is also switched on by --release / GENAI_QUEST_RELEASE=1, so a
 *     release build's link check really fetches. Use it in the
 *     scheduled link-check job and for releases, not the per-push
 *     gate (third-party sites flake; per architecture §11 the CI
 *     link check is the offline layer plus this script's online mode
 *     where scheduled).
 * Usage: node scripts/check-links.mjs [--online] [--release]
 * Exit 0 = clean, 1 = errors, 2 = tooling failure.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "content");
// Schemas hold fixed identifiers ($schema, $id), not links to check.
const SCHEMAS = join(CONTENT, "schemas");
const release = process.argv.includes("--release") || process.env.GENAI_QUEST_RELEASE === "1";
const online = process.argv.includes("--online") || release;

function* walkJsonFiles(dir) {
  if (dir === SCHEMAS || !existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkJsonFiles(p);
    else if (entry.name.endsWith(".json")) yield p;
  }
}

function collectUrls(value, path, out) {
  if (typeof value === "string") {
    if (/^https?:\/\//.test(value)) out.push({ url: value, at: path });
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => collectUrls(v, `${path}.${i}`, out));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) collectUrls(v, path ? `${path}.${k}` : k, out);
  }
}

const errors = [];
const found = [];
for (const file of walkJsonFiles(CONTENT)) {
  let data;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    errors.push(`${relative(ROOT, file)} → (file) → json: does not parse (validate-content reports this in detail)`);
    continue;
  }
  const urls = [];
  collectUrls(data, "", urls);
  for (const u of urls) found.push({ ...u, file: relative(ROOT, file) });
}

const unique = new Map();
for (const f of found) {
  let parsed;
  try {
    parsed = new URL(f.url);
  } catch {
    errors.push(`${f.file} → ${f.at} → url-parse: "${f.url}" is not a valid URL`);
    continue;
  }
  if (parsed.protocol !== "https:") {
    errors.push(`${f.file} → ${f.at} → url-https: "${f.url}" must use https`);
  }
  if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(parsed.hostname)) {
    errors.push(`${f.file} → ${f.at} → url-host: "${f.url}" points at a local/private host`);
  }
  if (!unique.has(f.url)) unique.set(f.url, f);
}

if (online) {
  for (const { url, file, at } of unique.values()) {
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": "GenAI-Quest link check (M1-T5)" },
      });
      if (res.status >= 400) {
        errors.push(`${file} → ${at} → http-status: ${url} returned ${res.status}`);
      }
    } catch (e) {
      errors.push(`${file} → ${at} → fetch: ${url} — ${e.message}`);
    }
  }
}

if (!online) {
  console.warn(
    "check-links: OFFLINE mode — link targets were NOT fetched. This run verifies URL syntax " +
      "and host shape only and cannot detect dead links. Online verification: " +
      "`node scripts/check-links.mjs --online` (automatic with --release / GENAI_QUEST_RELEASE=1).",
  );
}
for (const e of errors) console.error(`ERROR ${e}`);
if (errors.length > 0) {
  console.error(`check-links: ${errors.length} error(s) across ${found.length} URL occurrence(s)`);
  process.exit(1);
}
console.log(
  `check-links: OK — ${found.length} URL occurrence(s), ${unique.size} unique, ` +
    (online ? "fetched live" : "offline syntax/host checks only (pass --online to fetch)"),
);
