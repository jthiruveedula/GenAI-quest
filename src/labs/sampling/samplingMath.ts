/**
 * Sampling maths — GenAI Quest M1-T9 (architecture §9.2: "Simulated,
 * real maths: softmax/top-k/top-p over a curated fixed logit vector,
 * seeded RNG").
 *
 * Everything here is pure and deterministic. The only randomness is the
 * seeded RNG from src/graders/rng.ts (FNV-1a + mulberry32) — `Math.random`
 * is never used, so a draw with a given seed and settings always lands
 * on the same token, in the lab and in any grader/test.
 */

import { createSeededRng } from "../../graders/rng";

export interface Candidate {
  token: string;
  logit: number;
}

export interface DistributionEntry {
  token: string;
  logit: number;
  /** Probability after temperature + filtering + renormalisation. */
  probability: number;
  /** Probability under plain softmax (temperature 1, no filtering). */
  baseProbability: number;
  /** True when top-k / top-p filtering removed this candidate. */
  filteredOut: boolean;
  /** Cumulative probability in ranked order (the M-13 marker axis). */
  cumulative: number;
}

export interface SamplingParams {
  /** > 0. Values below 1 sharpen, above 1 flatten. */
  temperature: number;
  /** 0 = disabled; otherwise keep only the k most likely candidates. */
  topK: number;
  /** 1 = disabled; otherwise keep the smallest set whose cumulative
   *  probability (at the current temperature) reaches topP. */
  topP: number;
}

export const DEFAULT_PARAMS: SamplingParams = { temperature: 1, topK: 0, topP: 1 };

/** Numerically stable softmax over logits scaled by temperature. */
export function softmax(logits: readonly number[], temperature = 1): number[] {
  if (logits.length === 0) return [];
  const t = temperature > 0 ? temperature : 1;
  const scaled = logits.map((l) => l / t);
  const max = Math.max(...scaled);
  const exps = scaled.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/**
 * The full sampling distribution for a candidate set: candidates are
 * ranked by logit (descending), temperature is applied, top-k and top-p
 * filters mark candidates out (in that order — top-p is computed on the
 * temperature-scaled distribution, as real decoders do), and the kept
 * set is renormalised to sum to 1.
 */
export function computeDistribution(
  candidates: readonly Candidate[],
  params: SamplingParams,
): DistributionEntry[] {
  const ranked = [...candidates].sort((a, b) => b.logit - a.logit);
  const scaledProbs = softmax(
    ranked.map((c) => c.logit),
    params.temperature,
  );
  const baseProbs = softmax(ranked.map((c) => c.logit));
  const baseByToken = new Map(ranked.map((c, i) => [c.token, baseProbs[i]]));

  const filtered = ranked.map((c, i) => {
    let out = false;
    if (params.topK > 0 && i >= params.topK) out = true;
    return { token: c.token, logit: c.logit, scaled: scaledProbs[i], out };
  });

  if (params.topP < 1) {
    let cum = 0;
    for (const entry of filtered) {
      if (entry.out) continue;
      // The candidate that crosses the threshold is kept (standard top-p).
      cum += entry.scaled;
      if (cum > params.topP) {
        // Everything after the crossing candidate is fenced off.
        const idx = filtered.indexOf(entry);
        for (let j = idx + 1; j < filtered.length; j++) filtered[j].out = true;
        break;
      }
    }
  }

  const keptSum = filtered.reduce((a, e) => (e.out ? a : a + e.scaled), 0);
  let cumulative = 0;
  return filtered.map((e) => {
    const probability = e.out || keptSum === 0 ? 0 : e.scaled / keptSum;
    cumulative += probability;
    return {
      token: e.token,
      logit: e.logit,
      probability,
      baseProbability: baseByToken.get(e.token) ?? 0,
      filteredOut: e.out,
      cumulative,
    };
  });
}

/**
 * The set of tokens surviving top-k/top-p at the given settings —
 * shaped for the set-match grader (submission = string[] of tokens).
 */
export function keptTokens(
  candidates: readonly Candidate[],
  params: SamplingParams,
): string[] {
  return computeDistribution(candidates, params)
    .filter((e) => !e.filteredOut)
    .map((e) => e.token);
}

export interface DrawResult {
  token: string;
  /** The token's (renormalised) probability at draw time. */
  probability: number;
  /** The uniform value drawn from the seeded RNG, in [0, 1). */
  uniform: number;
  /** Index into the distribution array. */
  index: number;
}

/**
 * Draw one token from a computed distribution with a seeded RNG.
 * The draw walks the cumulative axis (the M-13 marker): the uniform
 * value lands in exactly one token's cumulative band.
 */
export function drawToken(
  distribution: readonly DistributionEntry[],
  seed: string | number,
): DrawResult | null {
  const live = distribution
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.probability > 0);
  if (live.length === 0) return null;
  const rng = createSeededRng(seed);
  const uniform = rng.next();
  let before = 0;
  for (const { entry, index } of live) {
    if (uniform < before + entry.probability || entry === live[live.length - 1].entry) {
      return { token: entry.token, probability: entry.probability, uniform, index };
    }
    before += entry.probability;
  }
  const last = live[live.length - 1];
  return { token: last.entry.token, probability: last.entry.probability, uniform, index: last.index };
}

/**
 * Draw counts over N seeded draws (draw i uses seed `${seed}:${i}`, so
 * the whole histogram is reproducible). Shaped for numeric grading
 * (e.g. "the most likely token's share at T=0.5 is within tolerance").
 */
export function drawHistogram(
  candidates: readonly Candidate[],
  params: SamplingParams,
  seed: string | number,
  draws: number,
): Record<string, number> {
  const distribution = computeDistribution(candidates, params);
  const counts: Record<string, number> = {};
  for (const e of distribution) counts[e.token] = 0;
  for (let i = 0; i < draws; i++) {
    const r = drawToken(distribution, `${String(seed)}:${i}`);
    if (r) counts[r.token] = (counts[r.token] ?? 0) + 1;
  }
  return counts;
}

/**
 * Curated default candidate set: the fixed logit vector for the prompt
 * "The cat sat on the" — labelled in the UI as a curated example
 * (architecture §9.2 honesty rule), never as a live model's output.
 */
export const DEFAULT_CANDIDATES: Candidate[] = [
  { token: " mat", logit: 3.1 },
  { token: " floor", logit: 2.4 },
  { token: " roof", logit: 1.9 },
  { token: " sofa", logit: 1.6 },
  { token: " table", logit: 1.1 },
  { token: " moon", logit: 0.2 },
  { token: " banana", logit: -0.8 },
  { token: " quantum", logit: -1.6 },
];

export const DEFAULT_PROMPT = "The cat sat on the";
