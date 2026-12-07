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

import { createHash } from "node:crypto";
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

/** Panel M1-15: the grader kind each placement boundary is proven with. */
export const PLACEMENT_BOUNDARY_GRADERS = {
  "world-01": "numeric",
  "world-02": "state-predicate",
  "world-03": "set-match",
  "world-04": "sequence-match",
  "world-05": "numeric",
};
export const PLACEMENT_BOUNDARY_WORLDS = Object.keys(PLACEMENT_BOUNDARY_GRADERS);
export const PLACEMENT_MC_CAP = 6;

/** Deterministic JSON stringify (sorted keys) for artefact fingerprints. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/**
 * Panel M1-13 (a): a level's artefact fingerprint — the hash of its lab
 * scenario (lab type + scenario config + challenge prompt). Boss faults
 * and the simulated-data label are excluded: the fault list is the
 * boss's answer key, not its artefact. An explicit `lab.config.artefactId`
 * overrides the hash identity when present.
 */
export function artefactFingerprint(lv) {
  const config = { ...(lv?.lab?.config ?? {}) };
  delete config.faults;
  delete config.simulatedDataLabel;
  const artefactId = config.artefactId ?? null;
  delete config.artefactId;
  const payload = canonical({
    labType: lv?.lab?.labType ?? null,
    config,
    prompt: lv?.challenge?.prompt ?? null,
  });
  return { id: artefactId, hash: createHash("sha256").update(payload).digest("hex").slice(0, 16) };
}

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

      /* Panel M1-13 (b)+(c): transfer audit — ≥1 combination fault and
       * ≥1 symptom-only fault per boss. Migration gating mirrors the
       * factCheck gate: a boss whose faults declare NO kind is legacy
       * content (warning in dev, error in release); once any fault
       * declares a kind, partial migration is a hard error. */
      if (Array.isArray(faults)) {
        const faultIds = new Set(faults.map((f) => f.id));
        const declared = faults.filter((f) => f.kind);
        const gate = (field, rule, message) => {
          const finding = err(file, field, rule, message);
          if (release || declared.length > 0) errors.push(finding);
          else warnings.push({ ...finding, message: `${message} — warning in dev builds until content migrates (M1-13), error in release builds` });
        };
        const combos = faults.filter((f) => f.kind === "combination");
        if (combos.length === 0) {
          gate("lab.config.faults", "boss-fault-combination", `boss ${lv.id} has no combination fault — M1-13 requires at least one fault that only manifests when two taught faults interact`);
        }
        combos.forEach((f, i) => {
          const idx = faults.indexOf(f);
          void i;
          if (!Array.isArray(f.interactsWith) || f.interactsWith.length === 0) {
            errors.push(err(file, `lab.config.faults.${idx}.interactsWith`, "boss-fault-combination", `combination fault ${f.id} must name the faults it interacts with (interactsWith)`));
          } else {
            for (const other of f.interactsWith) {
              if (other === f.id || !faultIds.has(other)) {
                errors.push(err(file, `lab.config.faults.${idx}.interactsWith`, "boss-fault-interacts-missing", `combination fault ${f.id} interactsWith "${other}", which is not another fault of this boss`));
              }
            }
          }
        });
        const symptoms = faults.filter((f) => f.kind === "symptom-only");
        if (symptoms.length === 0) {
          gate("lab.config.faults", "boss-fault-symptom", `boss ${lv.id} has no symptom-only fault — M1-13 requires at least one fault visible only as a symptom, with a misleading surface cue`);
        }
        symptoms.forEach((f) => {
          const idx = faults.indexOf(f);
          if (!f.misleadingCue) {
            errors.push(err(file, `lab.config.faults.${idx}.misleadingCue`, "boss-fault-symptom", `symptom-only fault ${f.id} must name its misleading surface cue (misleadingCue)`));
          }
        });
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
      const worldLevels = [...(levelIdsByWorld.get(lv.worldId) ?? [])]
        .map((id) => byId.get(id))
        .filter(Boolean);
      const routeDeclared =
        worldById.get(lv.worldId)?.route != null || worldLevels.some((t) => t.role);
      /* M1-16: in a route-declared world the boss gate is spine + fork
       * quota — prerequisites must list the spine levels only; fork
       * levels are gated by the engine's quota, never by prerequisites. */
      const expected = new Set(
        worldLevels.filter((t) => !routeDeclared || t.role !== "fork").map((t) => t.id),
      );
      const have = new Set(lv.prerequisites ?? []);
      for (const id of expected) {
        if (!have.has(id)) {
          errors.push(err(file, "prerequisites", "boss-prereq-incomplete", `boss prerequisite list is missing ${id} — a boss requires ${routeDeclared ? "every spine level" : "all levels"} in its world (§5.2/M1-16)`));
        }
      }
      if (routeDeclared) {
        for (const t of worldLevels) {
          if (t.role === "fork" && have.has(t.id)) {
            errors.push(err(file, "prerequisites", "boss-fork-prereq", `boss prerequisites include fork level ${t.id} — fork levels are gated by the route quota (M1-16), not by prerequisites`));
          }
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

    /* Panel M1-13 (a): a boss artefact must be a NEW surface — its lab
     * scenario fingerprint may not equal any level artefact in the world. */
    for (const bossEntry of bosses) {
      const bf = artefactFingerprint(bossEntry.data);
      for (const { data: lv, file } of entries) {
        if (lv.type !== "level") continue;
        const lf = artefactFingerprint(lv);
        if ((bf.id && lf.id && bf.id === lf.id) || bf.hash === lf.hash) {
          errors.push(err(bossEntry.file, "lab", "boss-artefact-reuse", `boss ${bossEntry.data.id} reuses the artefact of ${lv.id} (${bf.id ? `artefactId ${bf.id}` : `scenario hash ${bf.hash}`}) — M1-13 requires a new surface, not a level's artefact`));
        }
      }
    }

    /* Panel M1-16: forked route structure. Enforced once a world opts in
     * (route in worlds.json or any role on its levels); a complete world
     * that has not opted in yet only warns. */
    {
      const world = worldById.get(worldId);
      const route = world?.route ?? null;
      const levelEntries = entries.filter((e) => e.data.type === "level");
      const routeDeclared = route != null || levelEntries.some((e) => e.data.role);
      if (routeDeclared) {
        const spineCount = route?.spineCount ?? 5;
        const forkGroupSize = route?.forkGroupSize ?? 3;
        const spine = levelEntries.filter((e) => e.data.role !== "fork");
        const fork = levelEntries.filter((e) => e.data.role === "fork");
        if (spine.length !== spineCount || fork.length !== forkGroupSize) {
          errors.push(err(`content/worlds/${world?.folder ?? worldId}`, "role", "fork-role-count", `${worldId} route declares ${spineCount} spine + ${forkGroupSize} fork, but content has ${spine.length} spine + ${fork.length} fork (M1-16)`));
        }
        for (const e of spine) {
          if (e.data.forkGroup) {
            errors.push(err(e.file, "forkGroup", "fork-group-on-spine", `spine level ${e.data.id} sets forkGroup ${e.data.forkGroup} — only fork levels belong to a fork group (M1-16)`));
          }
        }
        const groups = new Set();
        for (const e of fork) {
          if (!e.data.forkGroup) {
            errors.push(err(e.file, "forkGroup", "fork-group-missing", `fork level ${e.data.id} has no forkGroup — all fork levels in a world share one fork group (M1-16)`));
          } else {
            groups.add(e.data.forkGroup);
          }
        }
        if (groups.size > 1) {
          errors.push(err(`content/worlds/${world?.folder ?? worldId}`, "forkGroup", "fork-group-multiple", `${worldId} has ${groups.size} fork groups (${[...groups].join(", ")}) — exactly one fork group per world (M1-16)`));
        }
        if (route && (route.forkQuota < 1 || route.forkQuota > forkGroupSize)) {
          errors.push(err("content/worlds.json", `worlds.${worldId}.route.forkQuota`, "fork-quota-range", `forkQuota ${route.forkQuota} must be between 1 and the fork group size ${forkGroupSize} (M1-16)`));
        }
      } else if (levelEntries.length === 8 && bosses.length === 1) {
        warnings.push(err(`content/worlds/${world?.folder ?? worldId}`, "role", "fork-structure-undeclared", `${worldId} is a complete world with no forked route declared — M1-16 worlds carry 5 spine + a fork group of 3; declare route in worlds.json and role/forkGroup on its levels`));
      }
    }
  }

  return { errors, warnings };
}

/**
 * Placement rules (panel M1-15). Layer 1 (schema) runs in validateAll;
 * this is the custom layer. v1 files are legacy: they warn, never error,
 * until the content wave restructures them. v2 files are held to the
 * full performance-first contract.
 *
 * @returns {{errors: object[], warnings: object[]}}
 */
export function validatePlacement(placement) {
  const errors = [];
  const warnings = [];
  const file = "content/placement.json";
  if (!placement) return { errors, warnings };
  if (placement.schemaVersion === 1) {
    warnings.push(err(file, "schemaVersion", "placement-v1-deprecated", "placement.json is schemaVersion 1 (MC-total bands). M1-15 replaces it with performance-first v2: 5 mini-labs + bands over mini-lab scores. Restructure pending (content wave / T10 migration)."));
    return { errors, warnings };
  }
  if (placement.schemaVersion !== 2) return { errors, warnings };

  const items = Array.isArray(placement.items) ? placement.items : [];
  const miniLabs = items.filter((i) => i.kind === "mini-lab");
  const mc = items.filter((i) => i.kind === "multiple-choice");

  if (miniLabs.length !== PLACEMENT_BOUNDARY_WORLDS.length) {
    errors.push(err(file, "items", "placement-mini-lab-count", `v2 placement needs exactly ${PLACEMENT_BOUNDARY_WORLDS.length} mini-lab items (one per boundary), got ${miniLabs.length} (M1-15)`));
  }
  const covered = new Set(miniLabs.map((i) => i.worldId));
  for (const w of PLACEMENT_BOUNDARY_WORLDS) {
    if (!covered.has(w)) {
      errors.push(err(file, "items", "placement-boundary-coverage", `no mini-lab proves the ${w} boundary (M1-15)`));
    }
  }
  miniLabs.forEach((item, i) => {
    if (!item.labType) {
      errors.push(err(file, `items.${i}.labType`, "placement-mini-lab-type", `mini-lab ${item.id} has no labType — the T10 runner mounts it through a T9 lab shell (M1-15)`));
    }
    const expected = PLACEMENT_BOUNDARY_GRADERS[item.worldId];
    if (expected && item.grader?.kind !== expected) {
      errors.push(err(file, `items.${i}.grader.kind`, "placement-boundary-grader", `the ${item.worldId} boundary is proven with a ${expected} grader (M1-15), got ${item.grader?.kind}`));
    }
  });

  if (mc.length > PLACEMENT_MC_CAP) {
    errors.push(err(file, "items", "placement-mc-cap", `v2 placement allows at most ${PLACEMENT_MC_CAP} multiple-choice screen items, got ${mc.length} (M1-15)`));
  }
  items.forEach((item, i) => {
    if (item.kind === "multiple-choice" && item.screenOnly !== true) {
      errors.push(err(file, `items.${i}.screenOnly`, "placement-mc-screen-flag", `multiple-choice item ${item.id} must be flagged screenOnly: true — MC items never move bands (M1-15)`));
    }
  });

  const bands = Array.isArray(placement.bands) ? placement.bands : null;
  if (!bands) {
    errors.push(err(file, "bands", "placement-bands", "v2 placement must define `bands` over mini-lab scores — one per boundary world (M1-15)"));
  } else {
    const bandWorlds = new Set(bands.map((b) => b.worldId));
    if (bands.length !== PLACEMENT_BOUNDARY_WORLDS.length || PLACEMENT_BOUNDARY_WORLDS.some((w) => !bandWorlds.has(w))) {
      errors.push(err(file, "bands", "placement-bands", `bands must cover exactly the ${PLACEMENT_BOUNDARY_WORLDS.length} boundary worlds (${PLACEMENT_BOUNDARY_WORLDS.join(", ")}), got ${bands.map((b) => b.worldId).join(", ") || "none"} (M1-15)`));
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
    const placement = validatePlacement(input.placement);
    errors.push(...placement.errors);
    warnings.push(...placement.warnings);
  }
  for (const { data, file } of input.levels ?? []) {
    for (const f of validateLevelSchema(data)) errors.push({ file, ...f });
  }
  const cross = validateContentSet(input, options);
  errors.push(...cross.errors);
  warnings.push(...cross.warnings);
  return { errors, warnings };
}
