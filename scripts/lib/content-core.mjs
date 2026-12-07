/**
 * Content validation core — GenAI Quest M1-T5 (architecture §5.4).
 *
 * Two layers, shared by the CLI (scripts/validate-content.mjs) and the
 * Vitest content-invariant suite (tests/unit/content/):
 *   1. AJV against schemas/*.schema.json (draft-07 subset — see the note
 *      in level.schema.json on why not 2020-12).
 *   2. Custom cross-file rules from §5.4, each with a stable rule id.
 *
 * Every finding is { file, field, rule, message } — the CLI prints them
 * as `file → field → rule: message` and exits non-zero on any error.
 *
 * NOTE on the AJV dependency: `ajv` is NOT yet a direct dependency of
 * this repo (package.json is Builder A's file). It currently resolves
 * transitively (v6 via eslint / v8 via workbox-build); the schemas are
 * written in the draft-07 subset both majors validate identically.
 * Builder A should promote `ajv` to devDependencies — until then this
 * module fails with an explicit message instead of a stack trace.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

let Ajv = null;
try {
  const mod = await import("ajv");
  Ajv = mod.default ?? mod;
} catch {
  Ajv = null;
}

const SCHEMA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "schemas");

export const WORLD_IDS = ["world-01", "world-02", "world-03", "world-04", "world-05", "world-06"];
export const LAB_TYPES = [
  "tokenizer",
  "sampling-visualizer",
  "embedding-map",
  "chunking-retrieval",
  "attention-heatmap",
  "agent-stepper",
  "injection-game",
  "cost-calculator",
  "prompt-builder",
  "pipeline-debug",
  "generic-quiz",
];
export const HINT_COSTS = [10, 25, 50, 75, 100];
export const LAB_COMPLETION_XP = 20;
export const LEVEL_PASS_XP_MIN = 40;
export const LEVEL_PASS_XP_MAX = 60;
export const MC_PASS_XP_CAP = 15;
export const BOSS_XP = 200;
export const WORLD_XP_MIN = 680;
export const WORLD_XP_MAX = 840;
export const WORLD5_SOURCE_MAX_AGE_DAYS = 365;

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2, expert: 3 };

function loadSchema(name) {
  return JSON.parse(readFileSync(join(SCHEMA_DIR, name), "utf8"));
}

function makeAjv() {
  if (!Ajv) {
    throw new Error(
      "content-core: the `ajv` package could not be resolved. It is currently a transitive " +
        "dependency only — Builder A must add `ajv` to devDependencies (see M1-T5 report).",
    );
  }
  const ajv = new Ajv({ allErrors: true, strict: false });
  const level = loadSchema("level.schema.json");
  ajv.addSchema(level);
  ajv.addSchema(loadSchema("worlds.schema.json"));
  ajv.addSchema(loadSchema("prices.schema.json"));
  ajv.addSchema(loadSchema("placement.schema.json"));
  return { ajv, level };
}

function ajvErrors(validate, data) {
  if (validate(data)) return [];
  return (validate.errors ?? []).map((e) => {
    const inst = e.instancePath ?? e.dataPath ?? "";
    const field = inst ? inst.replace(/^\//, "").replace(/\//g, ".") : "(root)";
    return { field, rule: "schema", message: `${field} ${e.message ?? "is invalid"}`.trim() };
  });
}

/** Layer 1: schema-validate one parsed level object. Returns findings (without file). */
export function validateLevelSchema(data) {
  const { ajv, level } = makeAjv();
  const validate = ajv.compile(level);
  return ajvErrors(validate, data);
}

/** Layer 1: schema-validate worlds.json / prices.json / placement.json. */
export function validateIndexSchema(kind, data) {
  const { ajv } = makeAjv();
  const validate = ajv.getSchema(`https://genai-quest.local/schemas/${kind}.schema.json`);
  if (!validate) throw new Error(`content-core: schema not registered for ${kind}`);
  return ajvErrors(validate, data);
}

const err = (file, field, rule, message) => ({ file, field, rule, message });

function worldNum(worldId) {
  return Number(String(worldId).slice(-2));
}

function idWorldNum(id) {
  const m = /^w([1-6])-/.exec(id ?? "");
  return m ? Number(m[1]) : null;
}

/**
 * Layer 2: cross-file rules over a whole content set.
 *
 * @param {object} input
 * @param {Array<{data:object, file:string, folder:string}>} input.levels
 *        Parsed level files; `folder` is the containing folder name
 *        (e.g. "world-01-foundations").
 * @param {object|null} input.worlds  Parsed content/worlds.json (or null).
 * @param {object} [options]
 * @param {boolean} [options.release]  Release build: factCheck gate is an error.
 * @param {Date}    [options.now]      "Today" for the World-5 freshness rule.
 * @param {string[]} [options.registeredLabs]  Lab types with a registered
 *        component. Omit/null = registry not available (rule warns).
 * @param {string[]} [options.knownFigures]    Known figureIds. Omit/null = warns.
 * @returns {{errors: object[], warnings: object[]}}
 */
export function validateContentSet(input, options = {}) {
  const errors = [];
  const warnings = [];
  const levels = input.levels ?? [];
  const release = options.release === true;
  const now = options.now instanceof Date ? options.now : new Date();

  /* ---- worlds.json consistency ------------------------------------ */
  const worldById = new Map();
  if (input.worlds) {
    for (const w of input.worlds.worlds ?? []) {
      if (worldById.has(w.id)) {
        errors.push(err("content/worlds.json", "worlds", "worlds-duplicate-id", `duplicate world id ${w.id}`));
      }
      worldById.set(w.id, w);
      const n = worldNum(w.id);
      if (w.order !== n) {
        errors.push(err("content/worlds.json", `worlds.${w.id}.order`, "worlds-order", `world ${w.id} has order ${w.order}, expected ${n}`));
      }
      if (w.bossId !== `w${n}-boss`) {
        errors.push(err("content/worlds.json", `worlds.${w.id}.bossId`, "worlds-boss-id", `world ${w.id} bossId ${w.bossId}, expected w${n}-boss`));
      }
      if (!w.folder?.startsWith(`${w.id}-`)) {
        errors.push(err("content/worlds.json", `worlds.${w.id}.folder`, "worlds-folder", `folder ${w.folder} does not start with ${w.id}-`));
      }
    }
    for (const id of WORLD_IDS) {
      if (!worldById.has(id)) {
        errors.push(err("content/worlds.json", "worlds", "worlds-missing", `worlds.json is missing ${id}`));
      }
    }
  }

  /* ---- per-level rules --------------------------------------------- */
  const byId = new Map();
  const slugSeen = new Map();
  for (const { data: lv, file, folder } of levels) {
    if (byId.has(lv.id)) {
      errors.push(err(file, "id", "unique-id", `duplicate level id ${lv.id}`));
    } else {
      byId.set(lv.id, lv);
    }
    const slugKey = `${lv.worldId}/${lv.slug}`;
    if (slugSeen.has(slugKey)) {
      errors.push(err(file, "slug", "unique-slug", `duplicate slug ${lv.slug} in ${lv.worldId} (also in ${slugSeen.get(slugKey)})`));
    } else {
      slugSeen.set(slugKey, file);
    }

    if (idWorldNum(lv.id) !== worldNum(lv.worldId)) {
      errors.push(err(file, "id", "id-world-mismatch", `id ${lv.id} does not belong to ${lv.worldId}`));
    }

    const world = worldById.get(lv.worldId);
    if (input.worlds && !world) {
      errors.push(err(file, "worldId", "world-not-in-index", `${lv.worldId} is not listed in worlds.json`));
    }
    if (world && folder && folder !== world.folder) {
      errors.push(err(file, "worldId", "folder-world-mismatch", `file lives in ${folder}/ but worldId ${lv.worldId} maps to ${world.folder}/`));
    }

    if (lv.type === "boss" && lv.id !== `w${worldNum(lv.worldId)}-boss`) {
      errors.push(err(file, "id", "boss-id", `boss of ${lv.worldId} must have id w${worldNum(lv.worldId)}-boss, got ${lv.id}`));
    }
    if (lv.type === "level" && lv.id?.endsWith("-boss")) {
      errors.push(err(file, "id", "boss-id", `level id ${lv.id} uses the boss suffix but type is "level"`));
    }

    /* XP (§5.3/§7.1): xpReward = lab 20 + challenge.passXp. */
    const passXp = lv.challenge?.passXp;
    const kind = lv.challenge?.grader?.kind;
    if (typeof passXp === "number" && lv.xpReward !== passXp + LAB_COMPLETION_XP) {
      errors.push(err(file, "xpReward", "xp-sum", `xpReward ${lv.xpReward} != challenge.passXp ${passXp} + lab XP ${LAB_COMPLETION_XP}`));
    }
    if (kind === "multiple-choice") {
      if (typeof passXp === "number" && passXp > MC_PASS_XP_CAP) {
        errors.push(err(file, "challenge.passXp", "mc-xp-cap", `multiple-choice challenges are warm-ups only: passXp ${passXp} exceeds the ${MC_PASS_XP_CAP} XP cap (§5.3)`));
      }
      const ci = lv.challenge?.grader?.correctIndex;
      const opts = lv.challenge?.grader?.options;
      if (Array.isArray(opts) && typeof ci === "number" && ci >= opts.length) {
        errors.push(err(file, "challenge.grader.correctIndex", "mc-correct-index", `correctIndex ${ci} is outside options (length ${opts.length})`));
      }
    } else if (lv.type === "level") {
      if (typeof passXp === "number" && (passXp < LEVEL_PASS_XP_MIN || passXp > LEVEL_PASS_XP_MAX)) {
        errors.push(err(file, "challenge.passXp", "xp-pass-range", `level passXp must be ${LEVEL_PASS_XP_MIN}–${LEVEL_PASS_XP_MAX} (§7.1), got ${passXp}`));
      }
    }
    if (lv.type === "boss" && lv.xpReward !== BOSS_XP) {
      errors.push(err(file, "xpReward", "xp-boss", `boss xpReward must be ${BOSS_XP} (§7.1), got ${lv.xpReward}`));
    }

    /* Hints (§7.4): fixed tier costs, purchasable in order. */
    const hints = Array.isArray(lv.hints) ? lv.hints : [];
    if (lv.type === "level" && hints.length !== 3) {
      errors.push(err(file, "hints", "hints-count", `levels have exactly 3 hints, got ${hints.length}`));
    }
    if (lv.type === "boss" && (hints.length < 3 || hints.length > 5)) {
      errors.push(err(file, "hints", "hints-count", `bosses have 3–5 hints, got ${hints.length}`));
    }
    hints.forEach((h, i) => {
      if (h.tier !== i + 1) {
        errors.push(err(file, `hints.${i}.tier`, "hints-tier-order", `hint ${i} has tier ${h.tier}, expected ${i + 1} (tiers are bought in order)`));
      }
      if (h.costXp !== HINT_COSTS[i]) {
        errors.push(err(file, `hints.${i}.costXp`, "hints-cost", `hint tier ${h.tier} must cost ${HINT_COSTS[i]} XP (§7.4), got ${h.costXp}`));
      }
    });

    /* Lab rules. */
    if (lv.lab?.labType === "generic-quiz" && worldNum(lv.worldId) >= 3) {
      errors.push(err(file, "lab.labType", "generic-quiz-forbidden", `generic-quiz is forbidden as a main lab in Worlds 3–6 (§5.3)`));
    }
    if (options.registeredLabs) {
      if (!options.registeredLabs.includes(lv.lab?.labType)) {
        errors.push(err(file, "lab.labType", "lab-not-registered", `labType ${lv.lab?.labType} has no registered component in src/labs/registry.ts`));
      }
    } else if (lv.lab) {
      warnings.push(err(file, "lab.labType", "lab-registry-unavailable", "src/labs/registry.ts not present yet — lab registration check skipped"));
    }

    /* Concept blocks: comparison shape + figure registry. */
    (lv.concept?.blocks ?? []).forEach((b, i) => {
      if (b.kind === "comparison") {
        (b.rows ?? []).forEach((row, j) => {
          if ((row.cells ?? []).length !== (b.columns ?? []).length) {
            errors.push(err(file, `concept.blocks.${i}.rows.${j}.cells`, "comparison-shape", `row "${row.label}" has ${row.cells?.length} cells for ${b.columns?.length} columns`));
          }
        });
      }
      if (b.kind === "figure") {
        if (options.knownFigures) {
          if (!options.knownFigures.includes(b.figureId)) {
            errors.push(err(file, `concept.blocks.${i}.figureId`, "figure-unknown", `figureId ${b.figureId} has no registered figure component`));
          }
        } else {
          warnings.push(err(file, `concept.blocks.${i}.figureId`, "figure-registry-unavailable", "no figure registry available — figureId existence check skipped"));
        }
      }
    });

    /* Boss faults (§5.3): 3–5 planted faults, each taught in-world. */
    if (lv.type === "boss") {
      const faults = lv.lab?.config?.faults;
      if (!Array.isArray(faults) || faults.length < 3 || faults.length > 5) {
        errors.push(err(file, "lab.config.faults", "boss-fault-count", `bosses plant 3–5 faults, got ${Array.isArray(faults) ? faults.length : "none"}`));
      } else {
        faults.forEach((f, i) => {
          if (idWorldNum(f.sourceLevel) !== worldNum(lv.worldId)) {
            errors.push(err(file, `lab.config.faults.${i}.sourceLevel`, "boss-fault-source-world", `fault ${f.id} maps to ${f.sourceLevel}, which is not in ${lv.worldId}`));
          }
        });
      }
      const gk = lv.challenge?.grader?.kind;
      if (gk !== "state-predicate" && gk !== "set-match") {
        errors.push(err(file, "challenge.grader.kind", "boss-grader-kind", `boss challenges grade with state-predicate or set-match (§5.3), got ${gk}`));
      }
    }

    /* goDeeper rules (§5.3): unconfirmed never ships published; W5 freshness. */
    (lv.goDeeper ?? []).forEach((s, i) => {
      if (lv.status === "published" && s.status === "unconfirmed") {
        errors.push(err(file, `goDeeper.${i}.status`, "godeeper-unconfirmed", `published level cites unconfirmed source "${s.title}" — unconfirmed sources fail the build (§5.3)`));
      }
      if (lv.worldId === "world-05" && s.verifiedOn) {
        const ageDays = (now.getTime() - new Date(`${s.verifiedOn}T00:00:00Z`).getTime()) / 86400000;
        if (Number.isFinite(ageDays) && ageDays > WORLD5_SOURCE_MAX_AGE_DAYS) {
          errors.push(err(file, `goDeeper.${i}.verifiedOn`, "godeeper-stale-world5", `World 5 source "${s.title}" was verified ${Math.floor(ageDays)} days ago; World 5 requires verification within 12 months (§5.3)`));
        }
      }
    });

    /* factCheck release gate (§5.2). */
    if (lv.status === "published" && lv.factCheck?.status !== "signed-off") {
      const finding = err(file, "factCheck.status", "factcheck-gate", `published level is not fact-check signed-off (status: ${lv.factCheck?.status})`);
      if (release) errors.push(finding);
      else warnings.push({ ...finding, message: `${finding.message} — warning in dev builds, error in release builds (§5.2)` });
    }
  }

  /* ---- cross-level rules ------------------------------------------- */
  const levelIdsByWorld = new Map();
  for (const { data: lv } of levels) {
    if (lv.type === "level") {
      if (!levelIdsByWorld.has(lv.worldId)) levelIdsByWorld.set(lv.worldId, new Set());
      levelIdsByWorld.get(lv.worldId).add(lv.id);
    }
  }

  for (const { data: lv, file } of levels) {
    for (const pre of lv.prerequisites ?? []) {
      const target = byId.get(pre);
      if (!target) {
        errors.push(err(file, "prerequisites", "prereq-missing", `prerequisite ${pre} does not exist`));
        continue;
      }
      const tw = worldNum(target.worldId);
      const mw = worldNum(lv.worldId);
      if (tw > mw) {
        errors.push(err(file, "prerequisites", "prereq-later-world", `prerequisite ${pre} is in a later world (${target.worldId}) than ${lv.id} (${lv.worldId})`));
      } else if (tw === mw && target.order >= lv.order) {
        errors.push(err(file, "prerequisites", "prereq-not-backward", `prerequisite ${pre} (order ${target.order}) does not point backwards from ${lv.id} (order ${lv.order}) in the same world`));
      }
    }
    if (lv.type === "boss") {
      const expected = levelIdsByWorld.get(lv.worldId) ?? new Set();
      const have = new Set(lv.prerequisites ?? []);
      for (const id of expected) {
        if (!have.has(id)) {
          errors.push(err(file, "prerequisites", "boss-prereq-incomplete", `boss prerequisite list is missing ${id} — a boss requires all levels in its world (§5.2)`));
        }
      }
    }
  }

  /* Prerequisite cycle detection (DFS over the id graph). */
  {
    const state = new Map(); // 0=unvisited 1=in-stack 2=done
    const stack = [];
    const visit = (id) => {
      state.set(id, 1);
      stack.push(id);
      const node = byId.get(id);
      for (const pre of node?.prerequisites ?? []) {
        if (!byId.has(pre)) continue;
        const s = state.get(pre) ?? 0;
        if (s === 1) {
          const cycle = [...stack.slice(stack.indexOf(pre)), pre].join(" → ");
          errors.push(err(`content (${id})`, "prerequisites", "prereq-cycle", `prerequisite cycle: ${cycle}`));
        } else if (s === 0) {
          visit(pre);
        }
      }
      stack.pop();
      state.set(id, 2);
    };
    for (const id of byId.keys()) if ((state.get(id) ?? 0) === 0) visit(id);
  }

  /* Per-world structural rules. */
  const byWorld = new Map();
  for (const entry of levels) {
    if (!byWorld.has(entry.data.worldId)) byWorld.set(entry.data.worldId, []);
    byWorld.get(entry.data.worldId).push(entry);
  }
  for (const [worldId, entries] of byWorld) {
    const sorted = [...entries].sort((a, b) => a.data.order - b.data.order);
    const orders = new Set();
    for (const { data: lv, file } of sorted) {
      if (orders.has(lv.order)) {
        errors.push(err(file, "order", "unique-order", `duplicate order ${lv.order} in ${worldId}`));
      }
      orders.add(lv.order);
    }
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1].data;
      const cur = sorted[i].data;
      if (DIFFICULTY_RANK[cur.difficulty] < DIFFICULTY_RANK[prev.difficulty]) {
        errors.push(err(sorted[i].file, "difficulty", "difficulty-decreasing", `difficulty decreases in ${worldId}: ${prev.id} is ${prev.difficulty}, ${cur.id} is ${cur.difficulty} (§5.2)`));
      }
    }
    if (worldId === "world-06") {
      for (const { data: lv, file } of entries) {
        if (DIFFICULTY_RANK[lv.difficulty] < DIFFICULTY_RANK.advanced) {
          errors.push(err(file, "difficulty", "difficulty-world6-floor", `World 6 levels must be advanced or expert (§5.2), ${lv.id} is ${lv.difficulty}`));
        }
      }
    }
    const bosses = entries.filter((e) => e.data.type === "boss");
    if (bosses.length > 1) {
      errors.push(err(bosses[1].file, "type", "boss-count", `${worldId} has ${bosses.length} bosses, expected 1`));
    }
    if (bosses.length === 1) {
      const maxOrder = Math.max(...entries.map((e) => e.data.order));
      if (bosses[0].data.order !== maxOrder) {
        errors.push(err(bosses[0].file, "order", "boss-not-max-order", `boss ${bosses[0].data.id} has order ${bosses[0].data.order} but the world's max order is ${maxOrder} (§5.4)`));
      }
    }
    /* World XP total (§7.1) — only meaningful for a complete world. */
    const publishedLevels = entries.filter((e) => e.data.type === "level" && e.data.status === "published");
    const publishedBoss = bosses.filter((e) => e.data.status === "published");
    if (publishedLevels.length === 8 && publishedBoss.length === 1) {
      const total = publishedLevels.reduce((sum, e) => sum + e.data.xpReward, 0) + publishedBoss[0].data.xpReward;
      if (total < WORLD_XP_MIN || total > WORLD_XP_MAX) {
        errors.push(err(`content/worlds/${worldId}`, "xpReward", "world-xp-total", `${worldId} totals ${total} XP; §7.1 expects ${WORLD_XP_MIN}–${WORLD_XP_MAX} per complete world`));
      }
    }
  }

  return { errors, warnings };
}

/**
 * Full validation of a content set: layer 1 (schema) + layer 2 (cross-file).
 * `levels` entries: { data, file, folder }.
 */
export function validateAll(input, options = {}) {
  const errors = [];
  const warnings = [];
  if (input.worlds) {
    for (const f of validateIndexSchema("worlds", input.worlds)) {
      errors.push({ file: "content/worlds.json", ...f });
    }
  }
  if (input.prices) {
    for (const f of validateIndexSchema("prices", input.prices)) {
      errors.push({ file: "content/prices.json", ...f });
    }
  }
  if (input.placement) {
    for (const f of validateIndexSchema("placement", input.placement)) {
      errors.push({ file: "content/placement.json", ...f });
    }
  }
  for (const { data, file } of input.levels ?? []) {
    for (const f of validateLevelSchema(data)) errors.push({ file, ...f });
  }
  const cross = validateContentSet(input, options);
  errors.push(...cross.errors);
  warnings.push(...cross.warnings);
  return { errors, warnings };
}
