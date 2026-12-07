/**
 * Cost-calculator benches — the pure core of the cost/latency lab
 * (labType "cost-calculator", architecture §9), used by World 5
 * (cost-ledger, latency-clock) and World 6 (lora-loom,
 * compression-press, tradeoff-ledger).
 *
 * Every figure is exact arithmetic over the level config's own rate
 * card / benchmark shape — no prices are invented here; the configs
 * carry the dated rate card and the lessons tell learners to
 * re-verify it. The contract tests assert these derivations
 * reproduce the challenges' targets from the configs alone.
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

/* ------------------------------------------------------------------ */
/* Rate-card models + request shapes (cost-ledger, compression-press,  */
/* tradeoff-ledger all ride on `referenceModels`)                      */
/* ------------------------------------------------------------------ */

export interface ReferenceModel {
  id: string;
  label: string;
  /** USD per 1M uncached input tokens (cost-ledger). */
  inputPerMillion: number | null;
  /** USD per 1M output tokens (cost-ledger). */
  outputPerMillion: number | null;
  /** USD per 1M cached input tokens (cost-ledger). */
  cachedInputPerMillion: number | null;
  /** Parameter count in billions (compression-press). */
  paramsBillions: number | null;
  /** The card's as-shipped precision (compression-press). */
  bitsPerWeight: number | null;
  /** MoE shape (tradeoff-ledger). */
  totalParamsBillions: number | null;
  activeParamsBillions: number | null;
}

export function parseReferenceModels(config: Record<string, unknown>): ReferenceModel[] {
  if (!Array.isArray(config.referenceModels)) return [];
  const out: ReferenceModel[] = [];
  for (const m of config.referenceModels) {
    if (!isRecord(m)) continue;
    const id = str(m.id);
    const label = str(m.label);
    if (!id || !label) continue;
    out.push({
      id,
      label,
      inputPerMillion: num(m.inputPerMillion),
      outputPerMillion: num(m.outputPerMillion),
      cachedInputPerMillion: num(m.cachedInputPerMillion),
      paramsBillions: num(m.paramsBillions),
      bitsPerWeight: num(m.bitsPerWeight),
      totalParamsBillions: num(m.totalParamsBillions),
      activeParamsBillions: num(m.activeParamsBillions),
    });
  }
  return out;
}

export interface CostRun {
  label: string;
  inputTokens: number;
  outputTokens: number;
}

export function parseCostRuns(config: Record<string, unknown>): CostRun[] {
  if (!Array.isArray(config.runs)) return [];
  const out: CostRun[] = [];
  for (const r of config.runs) {
    if (!isRecord(r)) continue;
    const label = str(r.label);
    const inputTokens = num(r.inputTokens);
    const outputTokens = num(r.outputTokens);
    if (label && inputTokens !== null && outputTokens !== null) {
      out.push({ label, inputTokens, outputTokens });
    }
  }
  return out;
}

/**
 * Price of one request on a rate-card model. Cached input tokens bill
 * at the cached rate; the rest of the input at the full rate; output
 * at the output rate. Rates are per million tokens.
 */
export function requestCostUsd(
  model: ReferenceModel,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
): number {
  const input = model.inputPerMillion ?? 0;
  const cachedRate = model.cachedInputPerMillion ?? input;
  const output = model.outputPerMillion ?? 0;
  const cached = Math.min(Math.max(cachedInputTokens, 0), inputTokens);
  return (
    ((inputTokens - cached) * input + cached * cachedRate + outputTokens * output) / 1_000_000
  );
}

/** The same request priced per thousand requests (the ledger's unit). */
export function costPer1kUsd(
  model: ReferenceModel,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
): number {
  return requestCostUsd(model, inputTokens, outputTokens, cachedInputTokens) * 1000;
}

/* ------------------------------------------------------------------ */
/* latency-clock (w5-l6)                                               */
/* ------------------------------------------------------------------ */

export interface LatencyRun {
  label: string;
  outputTokens: number;
  decodeTokensPerSecond: number;
  ttftSeconds: number;
}

export function parseLatencyRuns(config: Record<string, unknown>): LatencyRun[] {
  if (!Array.isArray(config.runs)) return [];
  const out: LatencyRun[] = [];
  for (const r of config.runs) {
    if (!isRecord(r)) continue;
    const label = str(r.label);
    const outputTokens = num(r.outputTokens);
    const decodeTokensPerSecond = num(r.decodeTokensPerSecond);
    const ttftSeconds = num(r.ttftSeconds);
    if (label && outputTokens !== null && decodeTokensPerSecond !== null && ttftSeconds !== null) {
      out.push({ label, outputTokens, decodeTokensPerSecond, ttftSeconds });
    }
  }
  return out;
}

/** Decode time for a run: output tokens at the measured decode rate. */
export function decodeSeconds(run: LatencyRun): number {
  return run.outputTokens / run.decodeTokensPerSecond;
}

/** Total wall-clock: time-to-first-token plus the decode (450/75 + 0.8 = 6.8 s). */
export function totalLatencySeconds(run: LatencyRun): number {
  return run.ttftSeconds + decodeSeconds(run);
}

/* ------------------------------------------------------------------ */
/* lora-loom (w6-l2)                                                   */
/* ------------------------------------------------------------------ */

export interface LoraBenchmark {
  matrixD: number;
  matrixK: number;
  rank: number;
  adapterParameters: number | null;
  fullParameters: number | null;
}

export function parseLoraBenchmark(config: Record<string, unknown>): LoraBenchmark | null {
  const b = isRecord(config.benchmark) ? config.benchmark : null;
  if (!b) return null;
  const matrixD = num(b.matrixD);
  const matrixK = num(b.matrixK);
  const rank = num(b.rank);
  if (matrixD === null || matrixK === null || rank === null) return null;
  return {
    matrixD,
    matrixK,
    rank,
    adapterParameters: num(b.adapterParameters),
    fullParameters: num(b.fullParameters),
  };
}

/** Trainable parameters of a LoRA adapter on a d×k matrix: r(d + k). */
export function loraTrainableParams(d: number, k: number, rank: number): number {
  return rank * (d + k);
}

/** Parameters of the full matrix the adapter stands in for: d × k. */
export function fullMatrixParams(d: number, k: number): number {
  return d * k;
}

/* ------------------------------------------------------------------ */
/* compression-press (w6-l3)                                           */
/* ------------------------------------------------------------------ */

/** Weight memory in decimal GB: params × bits per weight ÷ 8. */
export function weightMemoryGB(paramsBillions: number, bitsPerWeight: number): number {
  return (paramsBillions * bitsPerWeight) / 8;
}
