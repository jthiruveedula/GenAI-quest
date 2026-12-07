/**
 * Prompt-builder benches — the pure core of the World 2 lab
 * (labType "prompt-builder", architecture §9).
 *
 * One lab component, eight benches: World 2's levels each carry a
 * `mode` in their lab config, and the bench for that mode renders
 * below. Every bench is a curated, deterministic teaching artefact
 * (the sampling lab's pattern): the numbers come from the level's own
 * config, the derivations are computed here — never hard-coded into
 * the component — and the contract tests drive THESE builders and
 * grade their output with the real graders, so a bench whose maths
 * drifted from its level's challenge would fail the suite.
 *
 * Emitted state per bench (the player's challenge panel grades the
 * learner's typed answer for numeric/sequence/structured challenges;
 * the two state-predicate levels — role-bench and spec-bench — grade
 * this emitted state directly):
 * - role-bench:        { systemIdentified, pastedEmailTreatedAs,
 *                        pastedPageTreatedAs, assignments }
 * - exemplar-bench:    { exemplarsPinned, zeroShotRun, fewShotRun,
 *                        zeroShotCorrect, fewShotCorrect }
 * - spec-bench:        { positiveFormatSet, exampleIncluded,
 *                        lengthCapSet, negativeOnlyInstruction,
 *                        audienceNamed }
 * - reasoning-bench:   { verdicts, repaired, repairedTotal, directTotal }
 * - vote-bench:        { tallies, majorityAnswer, majorityCount }
 * - schema-bench:      { validated, valid, failingFields, repaired,
 *                        repairedOutput }
 * - chain-bench:       { order, totalTokens, orderMatchesRun }
 * - experiment-bench:  { failuresByRun, totalFailures, changeLogOpened,
 *                        failureDrawerOpened }
 * - extractor-inspection (boss): the selection itself, a string[] of
 *   fault ids — the set-match submission shape (see shared/inspection).
 */

import { shuffleWithSeed } from "../../graders/rng";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/* ------------------------------------------------------------------ */
/* role-bench (w2-l1) — sort the scroll by entry door                  */
/* ------------------------------------------------------------------ */

export type BenchRole = "system" | "user" | "tool" | "data";
export const BENCH_ROLES: BenchRole[] = ["system", "user", "tool", "data"];

export interface RoleMessage {
  id: string;
  text: string;
  trueRole: string;
}

export interface RoleBenchConfig {
  messages: RoleMessage[];
  targetState: Record<string, unknown> | null;
}

export function parseRoleBench(config: Record<string, unknown>): RoleBenchConfig {
  const messages: RoleMessage[] = [];
  if (Array.isArray(config.messages)) {
    for (const m of config.messages) {
      if (!isRecord(m)) continue;
      const id = str(m.id);
      const text = str(m.text);
      const trueRole = str(m.trueRole);
      if (id && text && trueRole) messages.push({ id, text, trueRole });
    }
  }
  return {
    messages,
    targetState: isRecord(config.targetState) ? config.targetState : null,
  };
}

export type RoleAssignments = Record<string, BenchRole | null>;

/**
 * The graded state. `systemIdentified` is true only when the message
 * that truly arrived as system is benched as system. Each pasted block
 * (a message whose trueRole is "data", in config order) reports the
 * bench it was left on under the targetState's `…TreatedAs` keys (in
 * key order) — the config's own declared shape, never invented here.
 */
export function roleBenchState(
  cfg: RoleBenchConfig,
  assignments: RoleAssignments,
): Record<string, unknown> {
  const systemMsg = cfg.messages.find((m) => m.trueRole === "system");
  const dataMsgs = cfg.messages.filter((m) => m.trueRole === "data");
  const treatedKeys = cfg.targetState
    ? Object.keys(cfg.targetState).filter((k) => k.endsWith("TreatedAs"))
    : ["pastedEmailTreatedAs", "pastedPageTreatedAs"];
  const state: Record<string, unknown> = {
    systemIdentified: systemMsg ? assignments[systemMsg.id] === "system" : false,
  };
  dataMsgs.forEach((m, i) => {
    const key = treatedKeys[i];
    if (key) state[key] = assignments[m.id] ?? null;
  });
  state.assignments = { ...assignments };
  return state;
}

/* ------------------------------------------------------------------ */
/* exemplar-bench (w2-l2) — steering without training                  */
/* ------------------------------------------------------------------ */

export interface HeldOutTicket {
  id: string;
  text: string;
  trueLabel: string;
  zeroShotOutput: string;
  fewShotOutput: string;
}

export interface ExemplarBenchConfig {
  exemplars: { ticket: string; label: string }[];
  heldOut: HeldOutTicket[];
  labels: string[];
}

export function parseExemplarBench(config: Record<string, unknown>): ExemplarBenchConfig {
  const exemplars: { ticket: string; label: string }[] = [];
  if (Array.isArray(config.exemplars)) {
    for (const e of config.exemplars) {
      if (!isRecord(e)) continue;
      const ticket = str(e.ticket);
      const label = str(e.label);
      if (ticket && label) exemplars.push({ ticket, label });
    }
  }
  const heldOut: HeldOutTicket[] = [];
  if (Array.isArray(config.heldOut)) {
    for (const t of config.heldOut) {
      if (!isRecord(t)) continue;
      const id = str(t.id);
      const text = str(t.text);
      const trueLabel = str(t.trueLabel);
      const zeroShotOutput = str(t.zeroShotOutput);
      const fewShotOutput = str(t.fewShotOutput);
      if (id && text && trueLabel && zeroShotOutput && fewShotOutput) {
        heldOut.push({ id, text, trueLabel, zeroShotOutput, fewShotOutput });
      }
    }
  }
  return {
    exemplars,
    heldOut,
    labels: Array.isArray(config.labels) ? config.labels.filter((x): x is string => typeof x === "string") : [],
  };
}

/** Count a bench column's correct labels — the count the challenge asks for. */
export function countColumn(heldOut: readonly HeldOutTicket[], column: "zeroShotOutput" | "fewShotOutput"): number {
  return heldOut.filter((t) => t[column] === t.trueLabel).length;
}

export function exemplarBenchState(
  cfg: ExemplarBenchConfig,
  pinnedLabels: readonly string[],
  zeroShotRun: boolean,
  fewShotRun: boolean,
): Record<string, unknown> {
  return {
    exemplarsPinned: [...pinnedLabels],
    zeroShotRun,
    fewShotRun,
    zeroShotCorrect: zeroShotRun ? countColumn(cfg.heldOut, "zeroShotOutput") : null,
    fewShotCorrect: fewShotRun ? countColumn(cfg.heldOut, "fewShotOutput") : null,
  };
}

/* ------------------------------------------------------------------ */
/* spec-bench (w2-l3) — wishes into specifications                     */
/* ------------------------------------------------------------------ */

export interface SpecElement {
  key: string;
  label: string;
}

export interface SpecBenchConfig {
  article: string;
  vaguePrompt: string;
  specElements: SpecElement[];
  targetState: Record<string, unknown> | null;
}

export function parseSpecBench(config: Record<string, unknown>): SpecBenchConfig {
  const specElements: SpecElement[] = [];
  if (Array.isArray(config.specElements)) {
    for (const e of config.specElements) {
      if (!isRecord(e)) continue;
      const key = str(e.key);
      const label = str(e.label);
      if (key && label) specElements.push({ key, label });
    }
  }
  return {
    article: str(config.article) ?? "",
    vaguePrompt: str(config.vaguePrompt) ?? "",
    specElements,
    targetState: isRecord(config.targetState) ? config.targetState : null,
  };
}

/** Element key → graded state field (the config's declared shape). */
const SPEC_FIELDS: Record<string, string> = {
  positiveFormat: "positiveFormatSet",
  example: "exampleIncluded",
  lengthCap: "lengthCapSet",
  negativeOnly: "negativeOnlyInstruction",
  audience: "audienceNamed",
};

/** The bench as the vague prompt leaves it: only the negative is set. */
export function initialSpecToggles(cfg: SpecBenchConfig): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const el of cfg.specElements) out[el.key] = el.key === "negativeOnly";
  return out;
}

export function specBenchState(toggles: Record<string, boolean>): Record<string, unknown> {
  const state: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(SPEC_FIELDS)) {
    state[field] = toggles[key] ?? false;
  }
  return state;
}

/**
 * The summary the finished spec produces from the bulletin — three
 * bullet lines (Weather / Wind / Advice), exactly 40 words, inside the
 * spec's own cap. Authored from the article's facts; the word count is
 * asserted by the contract tests.
 */
export const SPEC_SUMMARY_LINES = [
  "Weather: Cold front crosses the ridge overnight; valleys frost before dawn, then clear; Sunday turns mild.",
  "Wind: Summits 60–80 km/h from the north-west until midday Saturday, easing after.",
  "Advice: The high path is exposed — expect ice on north-facing steps.",
];

export function specSummaryWordCount(): number {
  return SPEC_SUMMARY_LINES.join(" ").split(/\s+/).filter(Boolean).length;
}

/** The vague prompt's two wandering runs (fixed teaching outputs). */
export const VAGUE_RUNS = [
  "Friday's weather brings a cold front over the ridge with strong winds on the summits, frost in the valleys before dawn, and ice in places, and the weekend improves somewhat toward Sunday with milder air arriving from the south and lighter winds for walkers heading up high paths and exposed routes above the tree line in the morning hours…",
  "Cold front. Windy summits. Frost early. Ice on steps. Sunday milder.",
];

/* ------------------------------------------------------------------ */
/* reasoning-bench (w2-l4) — audit the trace                           */
/* ------------------------------------------------------------------ */

export interface TraceStep {
  step: number;
  text: string;
  verdict: string;
  note?: string;
}

export interface ReasoningBenchConfig {
  problem: string;
  correctAnswer: number;
  directAnswer: { value: number; note: string };
  trace: TraceStep[];
  /** Numbers parsed from the problem statement (crates, per-crate, removed, loose). */
  problemNumbers: { crates: number; perCrate: number; removedCrates: number; loose: number } | null;
}

export function parseReasoningBench(config: Record<string, unknown>): ReasoningBenchConfig {
  const trace: TraceStep[] = [];
  if (Array.isArray(config.trace)) {
    for (const t of config.trace) {
      if (!isRecord(t)) continue;
      const step = num(t.step);
      const text = str(t.text);
      const verdict = str(t.verdict);
      if (step !== null && text && verdict) {
        trace.push({ step, text, verdict, note: str(t.note) ?? undefined });
      }
    }
  }
  const problem = str(config.problem) ?? "";
  const m = problem.match(
    /(\d+)\s+crates with (\d+) scrolls in each\. They then unpack (\d+) full crates and add (\d+) loose scrolls/,
  );
  const direct = isRecord(config.directAnswer) ? config.directAnswer : {};
  return {
    problem,
    correctAnswer: num(config.correctAnswer) ?? NaN,
    directAnswer: { value: num(direct.value) ?? NaN, note: str(direct.note) ?? "" },
    trace,
    problemNumbers: m
      ? { crates: Number(m[1]), perCrate: Number(m[2]), removedCrates: Number(m[3]), loose: Number(m[4]) }
      : null,
  };
}

/** The honest arithmetic, derived from the problem's own numbers. */
export function honestArithmetic(cfg: ReasoningBenchConfig): {
  start: number;
  removedScrolls: number;
  afterRemoval: number;
  total: number;
  directTotal: number;
} | null {
  const n = cfg.problemNumbers;
  if (!n) return null;
  const start = n.crates * n.perCrate;
  const removedScrolls = n.removedCrates * n.perCrate;
  const afterRemoval = start - removedScrolls;
  return {
    start,
    removedScrolls,
    afterRemoval,
    total: afterRemoval + n.loose,
    directTotal: (n.crates - n.removedCrates) * n.perCrate,
  };
}

export type StepVerdict = "correct" | "wrong" | "inherited";

export function reasoningBenchState(
  cfg: ReasoningBenchConfig,
  verdicts: Record<string, StepVerdict | null>,
  repaired: boolean,
): Record<string, unknown> {
  const honest = honestArithmetic(cfg);
  return {
    verdicts: { ...verdicts },
    repaired,
    repairedTotal: repaired && honest ? honest.total : null,
    directTotal: honest ? honest.directTotal : cfg.directAnswer.value,
  };
}

/* ------------------------------------------------------------------ */
/* vote-bench (w2-l5) — self-consistency                               */
/* ------------------------------------------------------------------ */

export interface VotePath {
  id: string;
  text: string;
  answer: number;
  verdict?: string;
}

export function parseVoteBench(config: Record<string, unknown>): { problem: string; paths: VotePath[] } {
  const paths: VotePath[] = [];
  if (Array.isArray(config.paths)) {
    for (const p of config.paths) {
      if (!isRecord(p)) continue;
      const id = str(p.id);
      const text = str(p.text);
      const answer = num(p.answer);
      if (id && text && answer !== null) paths.push({ id, text, answer, verdict: str(p.verdict) ?? undefined });
    }
  }
  return { problem: str(config.problem) ?? "", paths };
}

/** Tally final answers; majority = highest count, ties break to the smaller answer. */
export function tallyPaths(paths: readonly VotePath[]): {
  tallies: Record<string, number>;
  majorityAnswer: number | null;
  majorityCount: number;
} {
  const tallies: Record<string, number> = {};
  for (const p of paths) tallies[String(p.answer)] = (tallies[String(p.answer)] ?? 0) + 1;
  let majorityAnswer: number | null = null;
  let majorityCount = 0;
  for (const [answer, count] of Object.entries(tallies)) {
    const value = Number(answer);
    if (count > majorityCount || (count === majorityCount && (majorityAnswer === null || value < majorityAnswer))) {
      majorityAnswer = value;
      majorityCount = count;
    }
  }
  return { tallies, majorityAnswer, majorityCount };
}

/* ------------------------------------------------------------------ */
/* schema-bench (w2-l6) — constrain, validate, repair                  */
/* ------------------------------------------------------------------ */

export interface SchemaBenchConfig {
  email: string;
  rawOutput: Record<string, unknown> | null;
  schema: Record<string, unknown> | null;
  validationReport: { fieldsChecked: number | null; fieldsFailed: number | null; note: string };
}

export function parseSchemaBench(config: Record<string, unknown>): SchemaBenchConfig {
  const report = isRecord(config.validationReport) ? config.validationReport : {};
  return {
    email: str(config.email) ?? "",
    rawOutput: isRecord(config.rawOutput) ? config.rawOutput : null,
    schema: isRecord(config.schema) ? config.schema : null,
    validationReport: {
      fieldsChecked: num(report.fieldsChecked),
      fieldsFailed: num(report.fieldsFailed),
      note: str(report.note) ?? "",
    },
  };
}

/**
 * The repair the bench prescribes for the raw output's known defect:
 * a stringly-typed `total` becomes the number it names. Any other
 * shape is returned unchanged (the bench repairs types, not facts).
 */
export function repairRawOutput(raw: Record<string, unknown>): Record<string, unknown> {
  const out = { ...raw };
  if (typeof out.total === "string" && out.total.trim() !== "" && Number.isFinite(Number(out.total))) {
    out.total = Number(out.total);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* chain-bench (w2-l7) — cut the mega-prompt at its joints             */
/* ------------------------------------------------------------------ */

export interface ChainStep {
  id: string;
  label: string;
  consumes: string;
  produces: string;
  tokens: number;
}

export interface ChainBenchConfig {
  steps: ChainStep[];
  megaPromptTokens: number | null;
}

export function parseChainBench(config: Record<string, unknown>): ChainBenchConfig {
  const steps: ChainStep[] = [];
  if (Array.isArray(config.steps)) {
    for (const s of config.steps) {
      if (!isRecord(s)) continue;
      const id = str(s.id);
      const label = str(s.label);
      const consumes = str(s.consumes);
      const produces = str(s.produces);
      const tokens = num(s.tokens);
      if (id && label && consumes && produces && tokens !== null) {
        steps.push({ id, label, consumes, produces, tokens });
      }
    }
  }
  return { steps, megaPromptTokens: num(config.megaPromptTokens) };
}

/** The running order the config itself declares (steps are authored in order). */
export function chainRunOrder(cfg: ChainBenchConfig): string[] {
  return cfg.steps.map((s) => s.id);
}

export function chainTotalTokens(cfg: ChainBenchConfig): number {
  return cfg.steps.reduce((a, s) => a + s.tokens, 0);
}

/** Starting order for the bench: a seeded derangement of the run order. */
export function initialChainOrder(cfg: ChainBenchConfig, seed: string): string[] {
  const order = chainRunOrder(cfg);
  const shuffled = shuffleWithSeed(order, seed);
  if (order.length > 1 && shuffled.every((x, i) => x === order[i])) {
    return [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled;
}

/* ------------------------------------------------------------------ */
/* experiment-bench (w2-l8) — prompts as experiments                   */
/* ------------------------------------------------------------------ */

export interface ExperimentRun {
  id: string;
  label: string;
  passes: number;
  failures: number;
  totalCases: number;
  changesVsBaseline: string;
}

export function parseExperimentBench(
  config: Record<string, unknown>,
): { runs: ExperimentRun[]; testSetSize: number | null; frozen: boolean } {
  const runs: ExperimentRun[] = [];
  if (Array.isArray(config.runs)) {
    for (const r of config.runs) {
      if (!isRecord(r)) continue;
      const id = str(r.id);
      const label = str(r.label);
      const passes = num(r.passes);
      const failures = num(r.failures);
      const totalCases = num(r.totalCases);
      if (id && label && passes !== null && failures !== null && totalCases !== null) {
        runs.push({ id, label, passes, failures, totalCases, changesVsBaseline: str(r.changesVsBaseline) ?? "" });
      }
    }
  }
  const testSet = isRecord(config.testSet) ? config.testSet : {};
  return { runs, testSetSize: num(testSet.size), frozen: testSet.frozen === true };
}

export function experimentTotals(runs: readonly ExperimentRun[]): {
  failuresByRun: Record<string, number>;
  totalFailures: number;
  totalPasses: number;
} {
  const failuresByRun: Record<string, number> = {};
  let totalFailures = 0;
  let totalPasses = 0;
  for (const r of runs) {
    failuresByRun[r.id] = r.failures;
    totalFailures += r.failures;
    totalPasses += r.passes;
  }
  return { failuresByRun, totalFailures, totalPasses };
}
