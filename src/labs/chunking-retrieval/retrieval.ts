/**
 * Retrieval benches — the pure core of the World 3 retrieval lab
 * (labType "chunking-retrieval", architecture §9).
 *
 * Six benches over the toy harbour archive. As with the other labs,
 * the numbers are computed here from the level's own config —
 * shared-word counts tokenised live, answerable questions checked
 * against the authored chunk maps, recall/precision counted from the
 * sets — and the contract tests assert the computations reproduce
 * both the config's declared readouts and the challenges' targets.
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

/* ------------------------------------------------------------------ */
/* finder-comparison (w3-l2)                                           */
/* ------------------------------------------------------------------ */

/** Function words carry no topical weight on either bench. */
const STOPWORDS = new Set([
  "a", "an", "the", "does", "do", "is", "are", "what", "when", "where", "who",
  "how", "much", "for", "to", "of", "on", "in", "at", "it", "its", "can", "i",
]);

export function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9:-]+/)
    .filter(Boolean);
}

export function contentWords(text: string): string[] {
  return tokenise(text).filter((w) => !STOPWORDS.has(w));
}

/** Content words shared by query and document, in query order. */
export function sharedContentWords(query: string, document: string): string[] {
  const docWords = new Set(contentWords(document));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of contentWords(query)) {
    if (docWords.has(w) && !seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
  }
  return out;
}

export interface FinderQuery {
  id: string;
  text: string;
  winningFinder: string;
}

export interface FinderComparisonConfig {
  paraphrasePair: {
    query: string;
    document: string;
    declaredShared: string[];
    declaredCount: number | null;
    missedSynonyms: { queryWord: string; documentWord: string }[];
  } | null;
  exactTermPair: { query: string; winningFinder: string; reason: string } | null;
  challengeQueries: FinderQuery[];
}

export function parseFinderComparison(config: Record<string, unknown>): FinderComparisonConfig {
  const pp = isRecord(config.paraphrasePair) ? config.paraphrasePair : null;
  const et = isRecord(config.exactTermPair) ? config.exactTermPair : null;
  const challengeQueries: FinderQuery[] = [];
  if (Array.isArray(config.challengeQueries)) {
    for (const q of config.challengeQueries) {
      if (!isRecord(q)) continue;
      const id = str(q.id);
      const text = str(q.text);
      const winningFinder = str(q.winningFinder);
      if (id && text && winningFinder) challengeQueries.push({ id, text, winningFinder });
    }
  }
  return {
    paraphrasePair: pp
      ? {
          query: str(pp.query) ?? "",
          document: str(pp.document) ?? "",
          declaredShared: strList(pp.sharedContentWords),
          declaredCount: num(pp.sharedContentWordCount),
          missedSynonyms: Array.isArray(pp.missedSynonyms)
            ? pp.missedSynonyms
                .filter(isRecord)
                .map((s) => ({ queryWord: str(s.queryWord) ?? "", documentWord: str(s.documentWord) ?? "" }))
                .filter((s) => s.queryWord && s.documentWord)
            : [],
        }
      : null,
    exactTermPair: et
      ? { query: str(et.query) ?? "", winningFinder: str(et.winningFinder) ?? "", reason: str(et.reason) ?? "" }
      : null,
    challengeQueries,
  };
}

/** The query ids the word-matcher should lead on — the challenge's expected set. */
export function keywordWinners(cfg: FinderComparisonConfig): string[] {
  return cfg.challengeQueries.filter((q) => q.winningFinder === "keyword").map((q) => q.id);
}

/* ------------------------------------------------------------------ */
/* chunking-strategies (w3-l4)                                         */
/* ------------------------------------------------------------------ */

export interface ChunkStrategy {
  name: string;
  chunks: number[][];
  declaredAnswerable: number | null;
}

export interface ChunkingConfig {
  documentTokens: number;
  strategies: ChunkStrategy[];
  questionPairs: [number, number][];
}

export function parseChunking(config: Record<string, unknown>): ChunkingConfig {
  const strategies: ChunkStrategy[] = [];
  if (Array.isArray(config.strategies)) {
    for (const s of config.strategies) {
      if (!isRecord(s)) continue;
      const name = str(s.name);
      const chunks: number[][] = Array.isArray(s.chunks)
        ? s.chunks
            .filter((c): c is unknown[] => Array.isArray(c))
            .map((c) => c.filter((x): x is number => typeof x === "number"))
        : [];
      if (name && chunks.length > 0) {
        strategies.push({ name, chunks, declaredAnswerable: num(s.questionsAnswerable) });
      }
    }
  }
  const questionPairs: [number, number][] = [];
  if (Array.isArray(config.questionPairs)) {
    for (const p of config.questionPairs) {
      if (Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number") {
        questionPairs.push([p[0], p[1]]);
      }
    }
  }
  return { documentTokens: num(config.documentTokens) ?? 0, strategies, questionPairs };
}

/** A two-section question is answerable iff some chunk holds both sections. */
export function answerableCount(strategy: ChunkStrategy, pairs: readonly [number, number][]): number {
  return pairs.filter(([a, b]) =>
    strategy.chunks.some((chunk) => chunk.includes(a) && chunk.includes(b)),
  ).length;
}

export interface OverlapResult {
  starts: number[];
  spans: { start: number; end: number }[];
  chunkCount: number;
  totalIndexed: number;
}

/**
 * The overlap patch, priced: chunks of `chunkSize` advancing by
 * (chunkSize − overlap) until the document is covered; the last chunk
 * holds only what remains. totalIndexed is what the index stores —
 * overlapped borders counted twice, because they are stored twice.
 */
export function overlapIndex(documentTokens: number, chunkSize: number, overlap: number): OverlapResult {
  const size = Math.max(1, Math.floor(chunkSize));
  const ov = Math.min(Math.max(0, Math.floor(overlap)), size - 1);
  const step = size - ov;
  const starts: number[] = [];
  const spans: { start: number; end: number }[] = [];
  for (let start = 0; start < documentTokens; start += step) {
    starts.push(start);
    spans.push({ start, end: Math.min(documentTokens, start + size) });
    if (start + size >= documentTokens) break;
  }
  return {
    starts,
    spans,
    chunkCount: spans.length,
    totalIndexed: spans.reduce((a, s) => a + (s.end - s.start), 0),
  };
}

/* ------------------------------------------------------------------ */
/* ann-recall (w3-l5)                                                  */
/* ------------------------------------------------------------------ */

export interface AnnConfig {
  exactTop5: string[];
  annReturned: string[];
}

export function parseAnn(config: Record<string, unknown>): AnnConfig {
  return { exactTop5: strList(config.exactTop5), annReturned: strList(config.annReturned) };
}

/** recall@k — of the exact top-k, how many the lift actually brought back. */
export function recallAtK(exact: readonly string[], returned: readonly string[], k: number): number {
  const top = exact.slice(0, k);
  if (top.length === 0) return 0;
  const got = new Set(returned);
  return top.filter((id) => got.has(id)).length / top.length;
}

export type AnnEffort = 1 | 2 | 3;

export const ANN_EFFORT_NOTES: Record<AnnEffort, string> = {
  1: "Few graph hops — the quick lift (the config's own catch).",
  2: "More hops: the lift swaps its weakest catch for the first exact scroll it had missed.",
  3: "Full effort: the lift walks until it matches the exact shelf — recall bought back with latency.",
};

/**
 * The effort dial's catches, derived deterministically from the
 * config's two lists: effort 1 is the authored approximate catch;
 * effort 2 repairs its last miss; effort 3 is the exact top-k itself.
 */
export function annLift(cfg: AnnConfig, effort: AnnEffort): string[] {
  if (effort === 3) return [...cfg.exactTop5];
  if (effort === 1) return [...cfg.annReturned];
  const exact = new Set(cfg.exactTop5);
  const missing = cfg.exactTop5.filter((id) => !cfg.annReturned.includes(id));
  const out = [...cfg.annReturned];
  for (let i = out.length - 1; i >= 0 && missing.length > 0; i--) {
    if (!exact.has(out[i])) {
      out[i] = missing.shift() as string;
      break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* rag-pipeline (w3-l6)                                                */
/* ------------------------------------------------------------------ */

export function parseStages(config: Record<string, unknown>): string[] {
  return strList(config.stages);
}

/** Authored bench readouts for one run of the harbour question, per stage index. */
export const RAG_STAGE_READOUTS = [
  "The question “When does the last ferry leave?” is pinned by the same plotter that pinned the archive — one chart, one space.",
  "The Crane lifts the nearest scrolls: S1 (the timetable), S2 (the fares), S3 (the charter clause).",
  "The bench is assembled: the question, then the lifted scrolls laid under it, verbatim.",
  "The answer is generated from the bench in front of the model: “The last ferry leaves at 18:30.”",
  "The answer's claim is tied to its span: [S1] — the timetable line that says exactly that.",
];

export const RAG_STAGE_LOSSES = [
  "Without the pin there is nothing to search with — the question never enters the chart.",
  "Without the lift the bench is empty: the model answers from its weights alone, uncitable and frozen at training.",
  "Without assembly the scrolls never reach the model — retrieval happened and changed nothing.",
  "Without generation the pipeline is a search engine: scrolls, but no answer.",
  "Without citations the answer may be right and is still uncheckable — the oath is what makes it trustworthy.",
];

/* ------------------------------------------------------------------ */
/* rerank-and-rewrite (w3-l7)                                          */
/* ------------------------------------------------------------------ */

export interface RankedScroll {
  id: string;
  relevant: boolean;
}

export interface RerankConfig {
  before: { top5: RankedScroll[]; declaredPrecision: number | null };
  after: { top5: RankedScroll[]; declaredPrecision: number | null };
  hyde: { question: string; hypotheticalAnswer: string; note: string } | null;
}

function parseRanked(v: unknown): { top5: RankedScroll[]; declaredPrecision: number | null } {
  const rec = isRecord(v) ? v : {};
  const top5: RankedScroll[] = [];
  if (Array.isArray(rec.top5)) {
    for (const s of rec.top5) {
      if (!isRecord(s)) continue;
      const id = str(s.id);
      if (id) top5.push({ id, relevant: s.relevant === true });
    }
  }
  return { top5, declaredPrecision: num(rec.precisionAt5) };
}

export function parseRerank(config: Record<string, unknown>): RerankConfig {
  const hyde = isRecord(config.hydeExample) ? config.hydeExample : null;
  return {
    before: parseRanked(config.beforeRerank),
    after: parseRanked(config.afterRerank),
    hyde: hyde
      ? {
          question: str(hyde.question) ?? "",
          hypotheticalAnswer: str(hyde.hypotheticalAnswer) ?? "",
          note: str(hyde.note) ?? "",
        }
      : null,
  };
}

/** precision@k — of the k scrolls at the top, the fraction that are relevant. */
export function precisionAtK(top: readonly RankedScroll[], k: number): number {
  const slice = top.slice(0, k);
  if (slice.length === 0) return 0;
  return slice.filter((s) => s.relevant).length / slice.length;
}

/* ------------------------------------------------------------------ */
/* entailment-check (w3-l8)                                            */
/* ------------------------------------------------------------------ */

export interface EntailmentClaim {
  id: string;
  text: string;
  citedSpan: string;
  entailed: boolean;
}

export interface EntailmentConfig {
  spans: { id: string; text: string }[];
  claims: EntailmentClaim[];
}

export function parseEntailment(config: Record<string, unknown>): EntailmentConfig {
  const spans: { id: string; text: string }[] = [];
  if (Array.isArray(config.spans)) {
    for (const s of config.spans) {
      if (!isRecord(s)) continue;
      const id = str(s.id);
      const text = str(s.text);
      if (id && text) spans.push({ id, text });
    }
  }
  const claims: EntailmentClaim[] = [];
  if (Array.isArray(config.claims)) {
    for (const c of config.claims) {
      if (!isRecord(c)) continue;
      const id = str(c.id);
      const text = str(c.text);
      const citedSpan = str(c.citedSpan);
      if (id && text && citedSpan) claims.push({ id, text, citedSpan, entailed: c.entailed === true });
    }
  }
  return { spans, claims };
}

/** The claims whose cited span actually entails them — the challenge's expected set. */
export function entailedClaimIds(cfg: EntailmentConfig): string[] {
  return cfg.claims.filter((c) => c.entailed).map((c) => c.id);
}

/* ------------------------------------------------------------------ */
/* eval-split (w5-l3)                                                  */
/* ------------------------------------------------------------------ */

export interface EvalSplitConfig {
  firstRelevantRanks: number[];
  queries: number | null;
  generationCard: string;
  documentTokens: number | null;
  targetState: Record<string, unknown> | null;
}

export function parseEvalSplit(config: Record<string, unknown>): EvalSplitConfig {
  const t = isRecord(config.testSet) ? config.testSet : {};
  return {
    firstRelevantRanks: Array.isArray(t.firstRelevantRanks)
      ? t.firstRelevantRanks.filter((x): x is number => typeof x === "number" && Number.isFinite(x))
      : [],
    queries: num(t.queries),
    generationCard: str(t.generationCard) ?? "",
    documentTokens: num(config.documentTokens),
    targetState: isRecord(config.targetState) ? config.targetState : null,
  };
}

/**
 * Mean reciprocal rank over the recorded first-relevant ranks:
 * [2, 1, 4] → (½ + 1 + ¼) / 3 ≈ 0.5833 — the split bench's graded
 * retrieval figure.
 */
export function meanReciprocalRank(ranks: readonly number[]): number {
  if (ranks.length === 0) return 0;
  return ranks.reduce((a, r) => a + 1 / r, 0) / ranks.length;
}

export interface EvalSplitChoices {
  retrievalScoredSeparately: boolean;
  generationScoredSeparately: boolean;
}

export function evalSplitState(
  choices: EvalSplitChoices,
  mrr: number,
): Record<string, unknown> {
  return {
    retrievalScoredSeparately: choices.retrievalScoredSeparately,
    generationScoredSeparately: choices.generationScoredSeparately,
    mrr,
  };
}
