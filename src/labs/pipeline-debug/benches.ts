/**
 * Pipeline-debug benches — the pure core of the World 5/6 modes of
 * the pipeline-debug lab (the inspection mode keeps the shared
 * inspection core in src/labs/shared/inspection).
 *
 * eval-ledger, trace-scope and fallback-ladder are state benches:
 * the emitted object is built here from the learner's settings and
 * graded against the config's declared targetState. judge-bench and
 * still-and-draft are arithmetic benches: Cohen's κ and the
 * temperature-softened distribution / speculative expectation are
 * computed here from the config's fixed dataset, and the contract
 * tests assert the computations reproduce the challenges' targets.
 */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** The config's declared target state (state benches), or null. */
export function parseTargetState(config: Record<string, unknown>): Record<string, unknown> | null {
  return isRecord(config.targetState) ? config.targetState : null;
}

/* ------------------------------------------------------------------ */
/* eval-ledger (w5-l1)                                                 */
/* ------------------------------------------------------------------ */

export interface EvalLedgerConfig {
  testSet: { name: string; cases: number | null; composition: string; grading: string } | null;
  targetState: Record<string, unknown> | null;
}

export function parseEvalLedger(config: Record<string, unknown>): EvalLedgerConfig {
  const t = isRecord(config.testSet) ? config.testSet : null;
  return {
    testSet: t
      ? {
          name: str(t.name) ?? "",
          cases: num(t.cases),
          composition: str(t.composition) ?? "",
          grading: str(t.grading) ?? "",
        }
      : null,
    targetState: parseTargetState(config),
  };
}

export interface LedgerChoices {
  goldenSetVersioned: boolean;
  adversarialCasesIncluded: boolean;
  passBarDefined: boolean;
}

export function ledgerState(choices: LedgerChoices): Record<string, unknown> {
  return {
    goldenSetVersioned: choices.goldenSetVersioned,
    adversarialCasesIncluded: choices.adversarialCasesIncluded,
    passBarDefined: choices.passBarDefined,
  };
}

/* ------------------------------------------------------------------ */
/* judge-bench (w5-l2)                                                 */
/* ------------------------------------------------------------------ */

export interface JudgeBenchConfig {
  pairs: number | null;
  observedAgreement: number | null;
  chanceAgreement: number | null;
  protocol: string;
}

export function parseJudgeBench(config: Record<string, unknown>): JudgeBenchConfig {
  const t = isRecord(config.testSet) ? config.testSet : {};
  return {
    pairs: num(t.pairs),
    observedAgreement: num(t.observedAgreement),
    chanceAgreement: num(t.chanceAgreement),
    protocol: str(t.protocol) ?? "",
  };
}

/** Cohen's κ from observed and chance agreement: (0.85−0.50)/(1−0.50) = 0.70. */
export function cohensKappa(observedAgreement: number, chanceAgreement: number): number {
  return (observedAgreement - chanceAgreement) / (1 - chanceAgreement);
}

/* ------------------------------------------------------------------ */
/* trace-scope (w5-l7)                                                 */
/* ------------------------------------------------------------------ */

export interface TraceScopeConfig {
  traceId: string;
  spans: string[];
  modelCallFields: string[];
  missingFields: string[];
  sampleUserText: string;
  targetState: Record<string, unknown> | null;
}

export function parseTraceScope(config: Record<string, unknown>): TraceScopeConfig {
  const p = isRecord(config.pipelineState) ? config.pipelineState : {};
  return {
    traceId: str(p.traceId) ?? "",
    spans: strList(p.spans),
    modelCallFields: strList(p.modelCallFields),
    missingFields: strList(p.missingFields),
    sampleUserText: str(p.sampleUserText) ?? "",
    targetState: parseTargetState(config),
  };
}

export interface TraceChoices {
  modelVersionLogged: boolean;
  tokenCountsLogged: boolean;
  piiRedacted: boolean;
}

export function traceState(choices: TraceChoices): Record<string, unknown> {
  return {
    modelVersionLogged: choices.modelVersionLogged,
    tokenCountsLogged: choices.tokenCountsLogged,
    piiRedacted: choices.piiRedacted,
  };
}

/* ------------------------------------------------------------------ */
/* fallback-ladder (w5-l8)                                             */
/* ------------------------------------------------------------------ */

export interface LadderStep {
  n: number;
  phase: string;
  text: string;
}

export function parseLadderSteps(config: Record<string, unknown>): LadderStep[] {
  if (!Array.isArray(config.steps)) return [];
  const out: LadderStep[] = [];
  for (const s of config.steps) {
    if (!isRecord(s)) continue;
    const phase = str(s.phase);
    const text = str(s.text);
    if (phase && text) out.push({ n: num(s.n) ?? out.length + 1, phase, text });
  }
  return out;
}

export interface LadderChoices {
  retryOnlyIdempotent: boolean;
  backoff: string;
  killSwitchPresent: boolean;
}

export function ladderState(choices: LadderChoices): Record<string, unknown> {
  return {
    retryOnlyIdempotent: choices.retryOnlyIdempotent,
    backoff: choices.backoff,
    killSwitchPresent: choices.killSwitchPresent,
  };
}

/* ------------------------------------------------------------------ */
/* still-and-draft (w6-l5)                                             */
/* ------------------------------------------------------------------ */

export interface StillBenchmark {
  teacherLogits: number[];
  temperature: number;
  draftAcceptance: number;
  draftLength: number;
}

export function parseStillBenchmark(config: Record<string, unknown>): StillBenchmark | null {
  const b = isRecord(config.benchmark) ? config.benchmark : null;
  if (!b) return null;
  const teacherLogits = Array.isArray(b.teacherLogits)
    ? b.teacherLogits.filter((x): x is number => typeof x === "number" && Number.isFinite(x))
    : [];
  const temperature = num(b.temperature);
  const draftAcceptance = num(b.draftAcceptance);
  const draftLength = num(b.draftLength);
  if (teacherLogits.length === 0 || temperature === null || draftAcceptance === null || draftLength === null) {
    return null;
  }
  return { teacherLogits, temperature, draftAcceptance, draftLength };
}

/**
 * Softmax at temperature T. Logits [3, 1, 0] at T=3 soften to
 * [0.5315, 0.2729, 0.1955] — the Still's graded figure.
 */
export function softmaxAtTemperature(logits: number[], temperature: number): number[] {
  if (logits.length === 0 || temperature <= 0) return [];
  const exps = logits.map((z) => Math.exp(z / temperature));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}

/**
 * Expected tokens per target-model pass under speculative decoding:
 * (1 − α^(γ+1)) / (1 − α). α=0.7, γ=4 → ≈2.77.
 */
export function expectedTokensPerPass(acceptance: number, draftLength: number): number {
  return (1 - Math.pow(acceptance, draftLength + 1)) / (1 - acceptance);
}
