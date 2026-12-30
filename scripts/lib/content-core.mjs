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
 * NOTE on the AJV dependency: `ajv` is a direct devDependency
 * (package.json). The schemas are written in the draft-07 subset, so
 * the layer-1 results do not depend on AJV major-version quirks; if
 * the import ever fails this module says so explicitly instead of
 * producing a stack trace.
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
/**
 * Hint cost tables, mirrored from src/engine/hints.ts (`hintCosts(isBoss)`):
 * levels sell exactly 3 tiers, bosses exactly 4. Panel R2 (Game Designer
 * #1): authored hint tiers must match the table length EXACTLY — a table
 * longer than the content sells a tier with nothing behind it (the W1
 * boss's phantom 5th tier), and content longer than the table is dead.
 */
export const LEVEL_HINT_COSTS = [10, 25, 50];
export const BOSS_HINT_COSTS = [10, 25, 50, 75];
export const LAB_COMPLETION_XP = 20;
export const LEVEL_PASS_XP_MIN = 40;
export const LEVEL_PASS_XP_MAX = 60;
export const MC_PASS_XP_CAP = 15;
export const BOSS_XP = 200;
export const WORLD_XP_MIN = 680;
export const WORLD_XP_MAX = 840;
export const WORLD5_SOURCE_MAX_AGE_DAYS = 365;

/**
 * Panel R2 (Game Designer #2): the Atlas rank ladder, duplicated from
 * src/engine/ranks.ts (the engine's single source of truth). The
 * validator is plain ESM and cannot import the TypeScript engine, so
 * the ladder is mirrored here for the `rank-supply` assertion; the
 * content suite carries a drift-guard test that imports the real
 * RANKS and fails if the two ever disagree.
 */
export const RANK_LADDER = [
  { name: "Novice Mapper", minLifetimeXp: 0 },
  { name: "Wayfinder", minLifetimeXp: 290 },
  { name: "Surveyor", minLifetimeXp: 780 },
  { name: "Chartwright", minLifetimeXp: 1500 },
  { name: "Atlas Keeper", minLifetimeXp: 2300 },
  { name: "Grand Cartographer of the Latent Atlas", minLifetimeXp: 3100 },
];

/**
 * Code review H-3: every top-level `lab.config` key the validator
 * knows about — the schema-defined blocks (prediction, opener,
 * mastery, shortcutVariant, stations, targetState, faults) plus the
 * scenario-data keys the shipped labs consume. A config key outside
 * this list is almost certainly a typo, and a typo'd block degrades
 * SILENTLY at runtime (the defensive readers just skip it), so the
 * validator warns `lab-config-unknown-key`. Warning, not error:
 * forward-compatible — a genuinely new block lands by adding its key
 * here (and a schema definition if it is learner-facing).
 */
export const KNOWN_CONFIG_KEYS = [
  "afterRerank", "annReturned", "approximation", "artefactId", "artefactNovelty",
  "article", "beforeRerank", "benchmark", "candidates", "challengeQueries",
  "claims", "correctAnswer", "directAnswer", "documentTokens", "email",
  "exactTermPair", "exactTop5", "examples", "exemplars", "faults", "focusToken",
  "gateNote", "heldOut", "hydeExample", "labels", "mastery",
  "megaPromptTokens", "messages", "mode", "opener", "paraphrasePair",
  "paths", "piles", "pins", "pipelineState", "prediction",
  "problem", "prompt", "queryLabel", "queryVector", "questionPairs",
  "rawOutput", "referenceModels", "runs", "schema", "sentence", "sentences",
  "shortcutVariant", "simulatedDataLabel", "snippets", "spans", "specElements",
  "stages", "stations", "steps", "strategies", "targetState",
  "testSet", "tokenizer", "trace", "vaguePrompt", "validationReport",
  "windowTokens",
];

/**
 * The generic (non-scenario) config blocks. The prompt-builder bench
 * rule (lab-config-mode) requires at least one key OUTSIDE this set —
 * that remainder is the scenario data the bench actually presents.
 */
const GENERIC_CONFIG_KEYS = new Set([
  "simulatedDataLabel", "mode", "mastery", "prediction", "opener",
  "shortcutVariant", "targetState", "stations", "faults", "artefactId",
]);

/**
 * Take the top-level keys of the `const REGISTRY = { ... }` table in a
 * TypeScript registry module (the lab registry and the figure
 * registry). The registries are TypeScript and this module is plain
 * ESM, so the CLI cannot import them directly; instead this reads the
 * REGISTRY object literal — the actual registration table — and takes
 * its top-level keys. (The previous lab implementation substring-
 * searched the whole file against a second hardcoded list: a
 * commented-out or merely mentioned type passed, and a genuinely
 * registered new type missing from the list false-failed. Code review
 * M-3.) Registry entries are formatted one per line as `  "key": {`;
 * the parse is scoped to the REGISTRY block and accepts only keys at
 * that position. Returns null when the source is not a string or no
 * REGISTRY block is found.
 */
function parseRegistryKeys(source) {
  if (typeof source !== "string") return null;
  const start = source.indexOf("const REGISTRY");
  if (start === -1) return null;
  const open = source.indexOf("{", start);
  if (open === -1) return null;
  let depth = 0;
  let end = -1;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }
  if (end === -1) return null;
  const block = source.slice(open, end + 1);
  const keys = [];
  for (const m of block.matchAll(/^ {2}"([^"]+)": \{/gm)) keys.push(m[1]);
  return keys;
}

/** The registered lab types, from `src/labs/registry.ts` source (see parseRegistryKeys). */
export function parseRegisteredLabs(source) {
  return parseRegistryKeys(source);
}

/**
 * The registered figureIds, from `src/components/figures/registry.ts`
 * source (see parseRegistryKeys). That registry maps each content
 * figureId to the component that draws it; validateContentSet checks
 * every figure block against these keys (rule figure-unknown).
 */
export function parseRegisteredFigures(source) {
  return parseRegistryKeys(source);
}

const DIFFICULTY_RANK = { beginner: 0, intermediate: 1, advanced: 2, expert: 3 };

function loadSchema(name) {
  return JSON.parse(readFileSync(join(SCHEMA_DIR, name), "utf8"));
}

function makeAjv() {
  if (!Ajv) {
    throw new Error(
      "content-core: the `ajv` package could not be resolved. It is a direct devDependency — run `npm install`.",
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
 * @param {string[]} [options.knownFigures]    figureIds registered in
 *        src/components/figures/registry.ts (parseRegisteredFigures);
 *        a figure block whose figureId is missing is an error
 *        (figure-unknown). Omit/null = registry not available: figure
 *        blocks warn `figure-registry-unavailable` and the check is
 *        skipped (code review M-3).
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

  /* Release scope (worlds.json `releaseStatus`): a "published" world
   * ships in the current release — the release gates below (lab
   * registration, fact-check sign-off) apply to it in full.
   * A "forthcoming" world may carry fully written content on disk,
   * but it does not ship: its files still get schema/shape and
   * structural validation, while the two release gates downgrade to
   * warnings that name the world as forthcoming. A world absent from
   * the index (or an index without the field) counts as published —
   * the pre-releaseStatus behaviour. */
  const isForthcoming = (worldId) => worldById.get(worldId)?.releaseStatus === "forthcoming";
  for (const w of worldById.values()) {
    if (w.releaseStatus !== undefined && w.releaseStatus !== "published" && w.releaseStatus !== "forthcoming") {
      errors.push(err("content/worlds.json", `worlds.${w.id}.releaseStatus`, "worlds-release-status", `world ${w.id} has releaseStatus ${JSON.stringify(w.releaseStatus)}, expected "published" or "forthcoming"`));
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

    /* Hints (§7.4 + R2 Game Designer #1): authored tiers must match the
     * engine's cost table for the level type exactly —
     * hints.length === hintCosts(isBoss).length — with per-tier costs
     * taken from the same table. */
    const hints = Array.isArray(lv.hints) ? lv.hints : [];
    const hintTable = lv.type === "boss" ? BOSS_HINT_COSTS : LEVEL_HINT_COSTS;
    if (hints.length !== hintTable.length) {
      errors.push(err(file, "hints", "hints-count", `${lv.type === "boss" ? "bosses" : "levels"} author exactly ${hintTable.length} hint tiers (the engine's ${lv.type === "boss" ? "boss" : "level"} cost table [${hintTable.join(", ")}]), got ${hints.length} — a mismatch means a purchasable tier with no content, or content the engine never sells (R2 Game Designer #1)`));
    }
    hints.forEach((h, i) => {
      if (h.tier !== i + 1) {
        errors.push(err(file, `hints.${i}.tier`, "hints-tier-order", `hint ${i} has tier ${h.tier}, expected ${i + 1} (tiers are bought in order)`));
      }
      if (i < hintTable.length && h.costXp !== hintTable[i]) {
        errors.push(err(file, `hints.${i}.costXp`, "hints-cost", `hint tier ${h.tier} must cost ${hintTable[i]} XP (§7.4), got ${h.costXp}`));
      }
    });

    /* Lab rules. */
    if (lv.lab?.labType === "generic-quiz" && worldNum(lv.worldId) >= 3) {
      errors.push(err(file, "lab.labType", "generic-quiz-forbidden", `generic-quiz is forbidden as a main lab in Worlds 3–6 (§5.3)`));
    }
    if (options.registeredLabs) {
      if (!options.registeredLabs.includes(lv.lab?.labType)) {
        const finding = err(file, "lab.labType", "lab-not-registered", `labType ${lv.lab?.labType} has no registered component in src/labs/registry.ts`);
        if (isForthcoming(lv.worldId)) {
          warnings.push({ ...finding, message: `${finding.message} — ${lv.worldId} is forthcoming (not in this release's scope), so this is a warning, not a release blocker; it becomes an error when the world is marked published` });
        } else {
          errors.push(finding);
        }
      }
    } else if (lv.lab) {
      warnings.push(err(file, "lab.labType", "lab-registry-unavailable", "src/labs/registry.ts not present yet — lab registration check skipped"));
    }

    /* Code review H-3: lab.config — the interactive heart of every
     * level — gets build-time validation for its known blocks. The
     * schema layer now types the blocks' shapes; this layer checks
     * the semantics a schema cannot express (grader-kind support,
     * threshold ordering, tolerance sanity, declared state shapes).
     * The runtime readers degrade silently on malformed blocks, so
     * every rule here names the feature that would silently vanish. */
    const cfg = lv.lab?.config;
    if (cfg && typeof cfg === "object" && !Array.isArray(cfg)) {
      for (const key of Object.keys(cfg)) {
        if (!KNOWN_CONFIG_KEYS.includes(key)) {
          warnings.push(err(file, `lab.config.${key}`, "lab-config-unknown-key", `lab.config key "${key}" is not a known config block — if this is a new block, add its key to KNOWN_CONFIG_KEYS in scripts/lib/content-core.mjs (and a schema definition if it is learner-facing); if it is a typo, the feature it names is silently off at runtime (code review H-3)`));
        }
      }

      /* Predict-Then-Play (M1-4): the PredictionGate supports numeric
       * and multiple-choice graders only — parsePrediction returns
       * null for anything else and the lab renders ungated. */
      const pred = cfg.prediction;
      if (pred !== undefined) {
        const bad = (field, message) => errors.push(err(file, field, "lab-config-prediction", message));
        if (!pred || typeof pred !== "object" || Array.isArray(pred)) {
          bad("lab.config.prediction", "prediction must be an object with prompt/grader/reveal — a malformed block silently removes the PredictionGate (code review H-3)");
        } else {
          if (typeof pred.prompt !== "string" || pred.prompt.length === 0) {
            bad("lab.config.prediction.prompt", "prediction.prompt must be a non-empty string");
          }
          if (typeof pred.reveal !== "string" || pred.reveal.length === 0) {
            bad("lab.config.prediction.reveal", "prediction.reveal must be a non-empty string — the reveal is what answers the learner's committed call; without it the prediction is never resolved");
          }
          const g = pred.grader;
          if (!g || typeof g !== "object") {
            bad("lab.config.prediction.grader", "prediction.grader is required — an ungraded prediction cannot be committed");
          } else if (g.kind !== "numeric" && g.kind !== "multiple-choice") {
            bad("lab.config.prediction.grader.kind", `prediction grader kind "${g.kind}" is not supported by the PredictionGate (numeric and multiple-choice only) — any other kind renders the lab ungated, silently (code review H-3)`);
          } else if (g.kind === "numeric") {
            if (typeof g.target !== "number" || !Number.isFinite(g.target)) {
              bad("lab.config.prediction.grader.target", "a numeric prediction needs a finite target");
            }
            if (g.tolerancePct !== undefined && (typeof g.tolerancePct !== "number" || g.tolerancePct < 0 || g.tolerancePct > 100)) {
              bad("lab.config.prediction.grader.tolerancePct", `prediction tolerancePct must be within 0–100, got ${g.tolerancePct}`);
            }
          } else {
            if (!Array.isArray(g.options) || g.options.length < 2 || g.options.some((o) => typeof o !== "string")) {
              bad("lab.config.prediction.grader.options", "a multiple-choice prediction needs at least two string options");
            } else if (!Number.isInteger(g.correctIndex) || g.correctIndex < 0 || g.correctIndex >= g.options.length) {
              bad("lab.config.prediction.grader.correctIndex", `prediction correctIndex ${g.correctIndex} is outside its ${g.options.length} options`);
            }
          }
        }
      }

      /* Mastery thresholds (M1-17): present rungs are numbers in
       * 0..1, ordered C < B < A ≤ S. S may EQUAL A — on bosses and
       * set-match levels the S grade is gated by an extra condition
       * (no extras banked), not by a higher score cut — but S may
       * never sit BELOW A. */
      const mastery = cfg.mastery;
      if (mastery !== undefined) {
        const bad = (field, message) => errors.push(err(file, field, "lab-config-mastery", message));
        const t = mastery && typeof mastery === "object" ? mastery.thresholds : undefined;
        if (!t || typeof t !== "object" || Array.isArray(t)) {
          bad("lab.config.mastery.thresholds", "mastery.thresholds must be an object of C/B/A/S cut points — without it the player falls back to a default ladder and the authored grades silently change (code review H-3)");
        } else {
          const rung = (r) => (typeof t[r] === "number" && Number.isFinite(t[r]) ? t[r] : undefined);
          for (const r of ["C", "B", "A", "S"]) {
            const v = t[r];
            if (v !== undefined && rung(r) === undefined) {
              bad(`lab.config.mastery.thresholds.${r}`, `mastery threshold ${r} must be a number within 0..1, got ${JSON.stringify(v)}`);
            }
            if (rung(r) !== undefined && (t[r] < 0 || t[r] > 1)) {
              bad(`lab.config.mastery.thresholds.${r}`, `mastery threshold ${r} must be within 0..1, got ${t[r]}`);
            }
          }
          const [c, b, a, s] = ["C", "B", "A", "S"].map(rung);
          if (c !== undefined && b !== undefined && !(c < b)) {
            bad("lab.config.mastery.thresholds", `mastery thresholds must be ordered C < B < A ≤ S, got C=${c}, B=${b}`);
          }
          if (b !== undefined && a !== undefined && !(b < a)) {
            bad("lab.config.mastery.thresholds", `mastery thresholds must be ordered C < B < A ≤ S, got B=${b}, A=${a}`);
          }
          if (a !== undefined && s !== undefined && !(s >= a)) {
            bad("lab.config.mastery.thresholds", `mastery threshold S=${s} sits below A=${a} — S may equal A only when the S grade is gated by an extra condition (as on bosses); it may never sit below A`);
          }
        }
      }

      /* Surveyor's Shortcut (M1-16): the same challenge as a numeric
       * re-run at a STRICTLY tighter tolerance than the main one. */
      const shortcut = cfg.shortcutVariant;
      if (shortcut !== undefined) {
        const bad = (field, message) => errors.push(err(file, field, "lab-config-shortcut", message));
        const g = shortcut && typeof shortcut === "object" ? shortcut.challenge?.grader : undefined;
        if (!g || typeof g !== "object") {
          bad("lab.config.shortcutVariant.challenge.grader", "shortcutVariant.challenge.grader is required — the shortcut is the main challenge re-run at a tighter tolerance");
        } else if (g.kind !== "numeric") {
          bad("lab.config.shortcutVariant.challenge.grader.kind", `shortcut grader must be numeric (a tolerance-tightened re-run of the main challenge), got "${g.kind}"`);
        } else if (typeof g.tolerancePct !== "number" || !Number.isFinite(g.tolerancePct) || g.tolerancePct < 0 || g.tolerancePct > 100) {
          bad("lab.config.shortcutVariant.challenge.grader.tolerancePct", `shortcut tolerancePct must be a number within 0–100, got ${JSON.stringify(g.tolerancePct)}`);
        } else {
          const main = lv.challenge?.grader;
          if (main?.kind === "numeric" && typeof main.tolerancePct === "number" && !(g.tolerancePct < main.tolerancePct)) {
            bad("lab.config.shortcutVariant.challenge.grader.tolerancePct", `shortcut tolerance ${g.tolerancePct}% is not tighter than the main challenge's ${main.tolerancePct}% — a shortcut that is not harder is not a shortcut`);
          }
        }
        const px = shortcut && typeof shortcut === "object" ? shortcut.challenge?.passXp : undefined;
        if (px !== undefined && (typeof px !== "number" || !(px > 0))) {
          bad("lab.config.shortcutVariant.challenge.passXp", `shortcut passXp must be a positive number when present, got ${JSON.stringify(px)}`);
        }
      }

      /* Retrieval opener shape (existence + charting of sourceLevel
       * are the opener-source-charted rule below; conceptTag's
       * taught-check is opener-concept-tag in the same block). */
      const opener = cfg.opener;
      if (opener !== undefined) {
        const bad = (field, message) => errors.push(err(file, field, "lab-config-opener", message));
        if (!opener || typeof opener !== "object" || Array.isArray(opener)) {
          bad("lab.config.opener", "opener must be an object with sourceLevel/xpBonus/prompt/grader");
        } else {
          if (typeof opener.sourceLevel !== "string" || !/^w[1-6]-l[1-8]$/.test(opener.sourceLevel)) {
            bad("lab.config.opener.sourceLevel", `opener.sourceLevel must be a level id like "w1-l2", got ${JSON.stringify(opener.sourceLevel)}`);
          }
          if (typeof opener.xpBonus !== "number" || !Number.isFinite(opener.xpBonus) || opener.xpBonus <= 0) {
            bad("lab.config.opener.xpBonus", `opener.xpBonus must be a positive number (the engine pays it as the review bonus and rank-supply counts it), got ${JSON.stringify(opener.xpBonus)}`);
          }
          if (opener.conceptTag !== undefined && (typeof opener.conceptTag !== "string" || opener.conceptTag.length === 0)) {
            bad("lab.config.opener.conceptTag", "opener.conceptTag, when present, must be a non-empty string naming a concept the source level teaches (panel R3)");
          }
        }
      }

      /* State-predicate contract (the L3/L6 bug class, as a rule):
       * every path the challenge grader checks must be declared in
       * the lab's state shape — targetState keys for flat labs, or
       * station ids + their stateShape fields for station labs. An
       * undeclared path can never be emitted, so its check can never
       * pass and the level is uncompletable. */
      if (lv.challenge?.grader?.kind === "state-predicate") {
        const bad = (field, message) => errors.push(err(file, field, "lab-config-state-shape", message));
        const targetState = cfg.targetState;
        const stations = cfg.stations;
        const hasTarget =
          targetState && typeof targetState === "object" && !Array.isArray(targetState) &&
          Object.keys(targetState).length > 0;
        const hasStations = Array.isArray(stations) && stations.length > 0;
        if (targetState !== undefined && !hasTarget) {
          bad("lab.config.targetState", "targetState must be a non-empty object declaring the state fields the challenge grades");
        }
        if (!hasTarget && !hasStations) {
          bad("lab.config", `state-predicate level ${lv.id} declares no state shape (no targetState, no stations) — its grader's checked paths have nothing to be validated against, which is exactly how the L3/L6 state-contract bug shipped (code review H-3)`);
        } else {
          const stationFields = new Map();
          if (hasStations) {
            stations.forEach((st, i) => {
              if (!st || typeof st !== "object" || typeof st.id !== "string" || st.id.length === 0) {
                bad(`lab.config.stations.${i}.id`, "each station needs a non-empty string id");
                return;
              }
              const shape = st.stateShape;
              if (!shape || typeof shape !== "object" || Array.isArray(shape) || Object.keys(shape).length === 0) {
                bad(`lab.config.stations.${i}.stateShape`, `station "${st.id}" declares no stateShape — the fields its checks grade are undeclared`);
              } else {
                stationFields.set(st.id, new Set(Object.keys(shape)));
              }
            });
          }
          const declared = [
            ...(hasTarget ? Object.keys(targetState) : []),
            ...[...stationFields.keys()].map((id) => `${id}.*`),
          ];
          for (const check of lv.challenge.grader.checks ?? []) {
            const path = typeof check?.path === "string" ? check.path : "";
            const [root, field] = path.split(".");
            if (stationFields.has(root)) {
              if (field !== undefined && !stationFields.get(root).has(field)) {
                bad("challenge.grader.checks", `check path "${path}" grades field "${field}", which station "${root}" does not declare in its stateShape (${[...stationFields.get(root)].join(", ")}) — the lab can never emit it, so the check can never pass (code review H-3)`);
              }
            } else if (!(hasTarget && Object.prototype.hasOwnProperty.call(targetState, root))) {
              bad("challenge.grader.checks", `check path "${path}" has root "${root}", which is not declared in the lab's state shape (${declared.join(", ") || "none"}) — the lab can never emit it, so the check can never pass (code review H-3)`);
            }
          }
        }
      }

      /* World 2 prompt-builder benches mount by mode and present
       * scenario data; both must exist (a missing mode or an empty
       * bench degrades silently in the lab shell). */
      if (lv.lab?.labType === "prompt-builder") {
        const bad = (field, message) => errors.push(err(file, field, "lab-config-mode", message));
        if (typeof cfg.mode !== "string" || cfg.mode.length === 0) {
          bad("lab.config.mode", `prompt-builder level ${lv.id} must name its bench mode (lab.config.mode, a non-empty string) — the bench mounts by mode, and a missing or empty mode degrades silently (code review H-3)`);
        }
        const scenarioKeys = Object.keys(cfg).filter((k) => !GENERIC_CONFIG_KEYS.has(k));
        if (scenarioKeys.length === 0) {
          bad("lab.config", `prompt-builder level ${lv.id} carries no scenario data beyond the generic blocks (mode/mastery/prediction/opener/…) — a bench with nothing on it`);
        }
      }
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
          warnings.push(err(file, `concept.blocks.${i}.figureId`, "figure-registry-unavailable", `src/components/figures/registry.ts not present or unparseable — figure registration check skipped for figureId "${b.figureId}"`));
        }
      }
    });

    /* The picker offers every labelled id, so a set-match with no wrong
     * option is passed by ticking everything. */
    if (lv.challenge?.grader?.kind === "set-match") {
      const { expected = [], labels = {} } = lv.challenge.grader;
      const unlabelled = expected.filter((id) => !labels[id]);
      if (unlabelled.length > 0) {
        errors.push(err(file, "challenge.grader.labels", "set-match-label", `expected items need a label: ${unlabelled.join(", ")}`));
      }
      if (Object.keys(labels).every((id) => expected.includes(id))) {
        errors.push(err(file, "challenge.grader.labels", "set-match-wrong-option", "every option offered is correct, so ticking everything passes; label at least one wrong option"));
      }
    }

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

    /* factCheck release gate (§5.2). Forthcoming worlds are outside
     * the release scope: the gate never errors for them, in either
     * mode — their sign-off is due when the world is marked
     * published, not before. */
    if (lv.status === "published" && lv.factCheck?.status !== "signed-off") {
      const finding = err(file, "factCheck.status", "factcheck-gate", `published level is not fact-check signed-off (status: ${lv.factCheck?.status})`);
      if (isForthcoming(lv.worldId)) {
        warnings.push({ ...finding, message: `${finding.message} — ${lv.worldId} is forthcoming (not in this release's scope), so the release fact-check gate does not apply; sign-off is required when the world is marked published` });
      } else if (release) errors.push(finding);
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

  /* Panel R2 (Game Designer #3): a retrieval opener fires as the FIRST
   * thing in its level, so its source material must already be charted
   * on EVERY route a learner can take to that level. A sourceLevel is
   * legal iff it is (a) a transitive prerequisite of the level, (b) a
   * pre-fork spine level — a spine level some fork level in the world
   * depends on, i.e. the spine prefix every fork route has charted
   * (for W1: w1-l1/w1-l2) — or (c) in an earlier world (worlds chart
   * in order). The fork (M1-16) made fork levels any-order and
   * spine/fork interleavable; openers authored against the old linear
   * order silently broke this, so it is a build error now. */
  {
    const prereqClosure = (id) => {
      const seen = new Set();
      const walk = (cur) => {
        for (const pre of byId.get(cur)?.prerequisites ?? []) {
          if (seen.has(pre) || !byId.has(pre)) continue;
          seen.add(pre);
          walk(pre);
        }
      };
      walk(id);
      return seen;
    };
    const preForkSpineByWorld = new Map();
    for (const { data: lv } of levels) {
      if (lv.type !== "level" || lv.role !== "fork") continue;
      if (!preForkSpineByWorld.has(lv.worldId)) preForkSpineByWorld.set(lv.worldId, new Set());
      const spine = preForkSpineByWorld.get(lv.worldId);
      for (const pre of prereqClosure(lv.id)) {
        const target = byId.get(pre);
        if (target && target.type === "level" && target.role !== "fork") spine.add(pre);
      }
    }
    for (const { data: lv, file } of levels) {
      const source = lv.lab?.config?.opener?.sourceLevel;
      if (!source) continue;
      const target = byId.get(source);
      if (!target) {
        errors.push(err(file, "lab.config.opener.sourceLevel", "opener-source-charted", `retrieval opener of ${lv.id} sources ${source}, which does not exist — the opener would quiz material no learner has charted (R2 Game Designer #3)`));
        continue;
      }
      /* Panel R3: when the opener names the Leitner concept it
       * quizzes (conceptTag), the tag must be one the SOURCE level
       * teaches — the player records the outcome against exactly
       * that tag, so a wrong tag files the memory against a concept
       * the learner never met there and the spacing quietly rots. */
      const tag = lv.lab?.config?.opener?.conceptTag;
      if (typeof tag === "string" && tag.length > 0 && !(target.concepts ?? []).includes(tag)) {
        errors.push(err(file, "lab.config.opener.conceptTag", "opener-concept-tag", `retrieval opener of ${lv.id} records against conceptTag "${tag}", which ${source} does not teach (its concepts: ${(target.concepts ?? []).join(", ") || "none"}) — the Leitner outcome would be filed against the wrong concept (panel R3). Author the tag the source level actually teaches, or teach the concept there`));
      }
      const legal =
        worldNum(target.worldId) < worldNum(lv.worldId) ||
        prereqClosure(lv.id).has(source) ||
        (preForkSpineByWorld.get(lv.worldId)?.has(source) ?? false);
      if (!legal) {
        errors.push(err(file, "lab.config.opener.sourceLevel", "opener-source-charted", `retrieval opener of ${lv.id} sources ${source}, which is not charted on every route to ${lv.id}: it is neither a transitive prerequisite of ${lv.id} nor a pre-fork spine level — a learner who reaches ${lv.id} first can be quizzed on untaught material (R2 Game Designer #3). Re-source the opener to a prerequisite or pre-fork spine level`));
      }
    }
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

  /* Panel R2 (Game Designer #2): rank supply. The ladder is tuned for
   * roughly one promotion per world, granted AT that world's boss pass:
   * world k (1-based) is tuned to grant rank index k+1 (W1 → Surveyor,
   * W2 → Chartwright, W3 → Atlas Keeper, W4 → Grand Cartographer).
   * The cumulative max XP supply through each complete world — level
   * and boss xpReward plus each opener's xpBonus, counted the way the
   * engine counts them — must reach that rank's threshold, or the
   * rank-up misses the boss-pass beat it was tuned for. Worlds past
   * the top rank carry no requirement. Cumulative supply is only
   * asserted across an unbroken run of complete worlds: the first
   * incomplete world stops the walk, since later totals would be
   * computed against a hole. */
  {
    const orderedWorlds = [...worldById.values()].sort((a, b) => a.order - b.order);
    let cumulative = 0;
    for (const w of orderedWorlds) {
      const entries = byWorld.get(w.id) ?? [];
      const publishedLevels = entries.filter((e) => e.data.type === "level" && e.data.status === "published");
      const publishedBoss = entries.filter((e) => e.data.type === "boss" && e.data.status === "published");
      if (publishedLevels.length !== 8 || publishedBoss.length !== 1) break;
      const supply = [...publishedLevels, ...publishedBoss].reduce((sum, e) => {
        const openerXp = e.data.lab?.config?.opener?.xpBonus;
        return sum + (e.data.xpReward ?? 0) + (typeof openerXp === "number" ? openerXp : 0);
      }, 0);
      cumulative += supply;
      const rank = RANK_LADDER[w.order + 1];
      if (rank && cumulative < rank.minLifetimeXp) {
        errors.push(err("content/worlds.json", `worlds.${w.id}`, "rank-supply", `cumulative XP supply through ${w.id} is ${cumulative} (levels + boss + opener bonuses), short of the ${rank.name} threshold ${rank.minLifetimeXp} that ${w.id} is tuned to grant at its boss pass (R2 Game Designer #2) — add supply in ${w.id} or retune the ladder in src/engine/ranks.ts`));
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
