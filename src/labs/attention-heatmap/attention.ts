/**
 * Attention-heatmap benches — the pure core of the attention lab
 * (labType "attention-heatmap", architecture §9), used by World 6's
 * kv-ledger and two-windows.
 *
 * The KV-cache figures are exact arithmetic over the config's stated
 * shape (2 × layers × KV heads × head_dim × bytes). The attention map
 * itself is illustrative — the configs say so in their
 * simulatedDataLabel — and is produced by a deterministic local-window
 * weighting (nearby tokens and repeats of the focus token weigh
 * most), never by a live model.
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
/* kv-ledger (w6-l4)                                                   */
/* ------------------------------------------------------------------ */

export interface KvBenchmark {
  layers: number;
  headDim: number;
  bytesPerElement: number;
  kvHeadsByMode: Record<string, number>;
}

export function parseKvBenchmark(config: Record<string, unknown>): KvBenchmark | null {
  const b = isRecord(config.benchmark) ? config.benchmark : null;
  if (!b) return null;
  const layers = num(b.layers);
  const headDim = num(b.headDim);
  const bytesPerElement = num(b.bytesPerElement);
  if (layers === null || headDim === null || bytesPerElement === null) return null;
  const kvHeadsByMode: Record<string, number> = {};
  if (isRecord(b.kvHeadsByMode)) {
    for (const [mode, heads] of Object.entries(b.kvHeadsByMode)) {
      const h = num(heads);
      if (h !== null) kvHeadsByMode[mode] = h;
    }
  }
  return { layers, headDim, bytesPerElement, kvHeadsByMode };
}

/**
 * KV cache bytes per token for one head-sharing scheme:
 * 2 (keys + values) × layers × KV heads × head_dim × bytes/element.
 * MHA 524,288 · GQA-8 131,072 · MQA 16,384 on the bench shape.
 */
export function kvBytesPerToken(bench: KvBenchmark, mode: string): number | null {
  const heads = bench.kvHeadsByMode[mode];
  if (heads === undefined) return null;
  return 2 * bench.layers * heads * bench.headDim * bench.bytesPerElement;
}

/* ------------------------------------------------------------------ */
/* The illustrative attention map (both modes)                         */
/* ------------------------------------------------------------------ */

/** The survey sentence as tokens (whitespace split, as authored). */
export function parseSentence(config: Record<string, unknown>): string[] {
  const s = str(config.sentence);
  return s ? s.split(/\s+/).filter(Boolean) : [];
}

export function parseFocusToken(config: Record<string, unknown>): string {
  return str(config.focusToken) ?? "";
}

/**
 * Illustrative attention weights from `focusIndex` over the sentence:
 * a local window (weight falls with distance) plus a self/repeat
 * boost, normalised to sum to 1. Deterministic — the same sentence
 * always draws the same map.
 */
export function attentionWeights(tokens: string[], focusIndex: number): number[] {
  if (tokens.length === 0 || focusIndex < 0 || focusIndex >= tokens.length) return [];
  const focus = tokens[focusIndex].toLowerCase();
  const raw = tokens.map((tok, j) => {
    let w = 1 / (1 + Math.abs(j - focusIndex));
    if (tok.toLowerCase() === focus) w += 0.75;
    return w;
  });
  const total = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => w / total);
}

/* ------------------------------------------------------------------ */
/* two-windows (w6-l6)                                                 */
/* ------------------------------------------------------------------ */

export interface AlignmentCandidate {
  token: string;
  weight: number;
}

export function parseCandidates(config: Record<string, unknown>): AlignmentCandidate[] {
  if (!Array.isArray(config.candidates)) return [];
  const out: AlignmentCandidate[] = [];
  for (const c of config.candidates) {
    if (!isRecord(c)) continue;
    const token = str(c.token);
    const weight = num(c.weight);
    if (token && weight !== null) out.push({ token, weight });
  }
  return out;
}

/** Candidate weights normalised to a distribution (they already sum ~1). */
export function normalisedWeights(candidates: AlignmentCandidate[]): number[] {
  const total = candidates.reduce((a, c) => a + c.weight, 0);
  if (total <= 0) return candidates.map(() => 0);
  return candidates.map((c) => c.weight / total);
}
