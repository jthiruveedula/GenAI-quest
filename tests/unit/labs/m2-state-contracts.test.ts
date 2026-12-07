/**
 * M2 lab state contracts — Worlds 2 and 3 (Wave B).
 *
 * For EVERY W2/W3 level: load the REAL level JSON from content/, drive
 * the lab's pure builders (the same modules the components emit
 * through) to the state the lesson teaches, and grade with the REAL
 * grade() from src/graders against the level's actual challenge spec.
 * A wrong state must fail. For levels whose challenge is answered in
 * the player's own answer surface (numeric / set / sequence /
 * structured), the contract is that the lab's derivations from the
 * config reproduce the grader's target — the bench must be able to
 * produce the answer the challenge grades.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Level } from "../../../src/content/types";
import { grade, validateSchemaSubset } from "../../../src/graders/grade";
import type { GraderSpec, JsonSchemaSubset } from "../../../src/graders/types";
import {
  flattenPipelineState,
  orderSelection,
  parseInspectionFaults,
} from "../../../src/labs/shared/inspection";
import {
  chainRunOrder,
  chainTotalTokens,
  countColumn,
  exemplarBenchState,
  experimentTotals,
  honestArithmetic,
  initialChainOrder,
  initialSpecToggles,
  parseChainBench,
  parseExemplarBench,
  parseExperimentBench,
  parseReasoningBench,
  parseRoleBench,
  parseSchemaBench,
  parseSpecBench,
  parseVoteBench,
  repairRawOutput,
  roleBenchState,
  specBenchState,
  specSummaryWordCount,
  tallyPaths,
  type RoleAssignments,
} from "../../../src/labs/prompt-builder/benches";
import {
  cosine,
  pairCount,
  parseBenchmark,
  parseWordPins,
  scaleVec,
  siameseCosines,
} from "../../../src/labs/embedding-map/embeddingMath";
import {
  annLift,
  answerableCount,
  entailedClaimIds,
  keywordWinners,
  overlapIndex,
  parseAnn,
  parseChunking,
  parseEntailment,
  parseFinderComparison,
  parseRerank,
  parseStages,
  precisionAtK,
  recallAtK,
  sharedContentWords,
} from "../../../src/labs/chunking-retrieval/retrieval";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function loadLevel(worldDir: string, file: string): Level {
  return JSON.parse(readFileSync(join(ROOT, "content", "worlds", worldDir, file), "utf8")) as Level;
}

const W2 = "world-02-prompting";
const W3 = "world-03-rag";

/* ------------------------------------------------------------------ */
/* W2-L1 — role-bench (state-predicate)                                */
/* ------------------------------------------------------------------ */

describe("W2-L1 contract (role-bench)", () => {
  const level = loadLevel(W2, "01-anatomy-of-a-prompt.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseRoleBench(level.lab.config as Record<string, unknown>);

  it("parses the six-piece scroll with the declared target state", () => {
    expect(level.lab.labType).toBe("prompt-builder");
    expect(cfg.messages).toHaveLength(6);
    expect(cfg.targetState).toEqual({
      pastedEmailTreatedAs: "data",
      pastedPageTreatedAs: "data",
      systemIdentified: true,
    });
  });

  it("passes when every piece is benched by its true role", () => {
    const assignments: RoleAssignments = Object.fromEntries(
      cfg.messages.map((m) => [m.id, m.trueRole as RoleAssignments[string]]),
    );
    const state = roleBenchState(cfg, assignments);
    expect(state).toMatchObject(cfg.targetState as Record<string, unknown>);
    const result = grade(spec, state);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("fails when the pasted blocks are obeyed as instructions", () => {
    const assignments: RoleAssignments = Object.fromEntries(
      cfg.messages.map((m) => [m.id, m.trueRole as RoleAssignments[string]]),
    );
    assignments["msg-data-email"] = "system";
    assignments["msg-data-page"] = "user";
    const result = grade(spec, roleBenchState(cfg, assignments));
    expect(result.pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W2-L2 — exemplar-bench (numeric: few-shot correct = 5)              */
/* ------------------------------------------------------------------ */

describe("W2-L2 contract (exemplar-bench)", () => {
  const level = loadLevel(W2, "02-few-shot-in-context-learning.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseExemplarBench(level.lab.config as Record<string, unknown>);

  it("the bench counts reproduce the grader target from the held-out set", () => {
    expect(cfg.exemplars).toHaveLength(3);
    expect(cfg.heldOut).toHaveLength(6);
    expect(countColumn(cfg.heldOut, "fewShotOutput")).toBe(5);
    expect(countColumn(cfg.heldOut, "zeroShotOutput")).toBe(3);
    expect(grade(spec, countColumn(cfg.heldOut, "fewShotOutput")).pass).toBe(true);
    expect(grade(spec, countColumn(cfg.heldOut, "zeroShotOutput")).pass).toBe(false);
  });

  it("the emitted bench state carries both run counts once run", () => {
    const state = exemplarBenchState(cfg, cfg.labels.slice(0, 3), true, true);
    expect(state.zeroShotCorrect).toBe(3);
    expect(state.fewShotCorrect).toBe(5);
  });
});

/* ------------------------------------------------------------------ */
/* W2-L3 — spec-bench (state-predicate)                                */
/* ------------------------------------------------------------------ */

describe("W2-L3 contract (spec-bench)", () => {
  const level = loadLevel(W2, "03-instruction-design.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseSpecBench(level.lab.config as Record<string, unknown>);

  it("the finished spec's state equals the declared target and passes", () => {
    const toggles = {
      ...initialSpecToggles(cfg),
      positiveFormat: true,
      example: true,
      lengthCap: true,
      negativeOnly: false,
    };
    const state = specBenchState(toggles);
    expect(state).toMatchObject(cfg.targetState as Record<string, unknown>);
    const result = grade(spec, state);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("the vague prompt's starting state fails", () => {
    const result = grade(spec, specBenchState(initialSpecToggles(cfg)));
    expect(result.pass).toBe(false);
  });

  it("the spec's own summary honours its 40-word cap exactly", () => {
    expect(specSummaryWordCount()).toBe(40);
  });
});

/* ------------------------------------------------------------------ */
/* W2-L4 — reasoning-bench (numeric: 111)                              */
/* ------------------------------------------------------------------ */

describe("W2-L4 contract (reasoning-bench)", () => {
  const level = loadLevel(W2, "04-chain-of-thought.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseReasoningBench(level.lab.config as Record<string, unknown>);

  it("honest arithmetic derived from the problem equals the target", () => {
    expect(cfg.problemNumbers).toEqual({ crates: 7, perCrate: 24, removedCrates: 3, loose: 15 });
    const honest = honestArithmetic(cfg);
    expect(honest).not.toBeNull();
    expect(honest?.start).toBe(168);
    expect(honest?.removedScrolls).toBe(72);
    expect(honest?.total).toBe(111);
    expect(honest?.total).toBe(cfg.correctAnswer);
    expect(grade(spec, honest?.total).pass).toBe(true);
  });

  it("the direct answer the bench warns against fails the grader", () => {
    expect(cfg.directAnswer.value).toBe(96);
    expect(honestArithmetic(cfg)?.directTotal).toBe(96);
    expect(grade(spec, 96).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W2-L5 — vote-bench (numeric: majority 8)                            */
/* ------------------------------------------------------------------ */

describe("W2-L5 contract (vote-bench)", () => {
  const level = loadLevel(W2, "05-self-consistency-decomposition-trees.json");
  const spec = level.challenge.grader as GraderSpec;
  const { paths } = parseVoteBench(level.lab.config as Record<string, unknown>);

  it("the tally's majority is the grader target", () => {
    expect(paths).toHaveLength(5);
    const tally = tallyPaths(paths);
    expect(tally.tallies).toEqual({ "2": 1, "8": 3, "37": 1 });
    expect(tally.majorityAnswer).toBe(8);
    expect(tally.majorityCount).toBe(3);
    expect(grade(spec, tally.majorityAnswer).pass).toBe(true);
    expect(grade(spec, 37).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W2-L6 — schema-bench (structured-output)                            */
/* ------------------------------------------------------------------ */

describe("W2-L6 contract (schema-bench)", () => {
  const level = loadLevel(W2, "06-structured-output.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseSchemaBench(level.lab.config as Record<string, unknown>);

  it("the raw output fails the challenge schema; the bench's repair passes", () => {
    expect(cfg.rawOutput).not.toBeNull();
    const raw = cfg.rawOutput as Record<string, unknown>;
    expect(typeof raw.total).toBe("string"); // the planted defect
    expect(grade(spec, raw).pass).toBe(false);
    const repaired = repairRawOutput(raw);
    expect(repaired.total).toBe(55);
    const result = grade(spec, repaired);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("the bench's own validation report agrees with the real validator", () => {
    const schema = (spec as { jsonSchema: JsonSchemaSubset }).jsonSchema;
    const errors = validateSchemaSubset(cfg.rawOutput, schema);
    expect(errors.length).toBeGreaterThan(0);
    expect(validateSchemaSubset(repairRawOutput(cfg.rawOutput as Record<string, unknown>), schema)).toEqual([]);
    expect(cfg.validationReport.fieldsChecked).toBe(4);
    expect(cfg.validationReport.fieldsFailed).toBe(1);
  });
});

/* ------------------------------------------------------------------ */
/* W2-L7 — chain-bench (sequence-match)                                */
/* ------------------------------------------------------------------ */

describe("W2-L7 contract (chain-bench)", () => {
  const level = loadLevel(W2, "07-prompt-chaining-and-dspy.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseChainBench(level.lab.config as Record<string, unknown>);

  it("the config's run order is the grader's expected sequence", () => {
    expect(chainRunOrder(cfg)).toEqual(["extract-fields", "classify-urgency", "draft-reply", "validate-reply"]);
    expect(grade(spec, chainRunOrder(cfg)).pass).toBe(true);
    expect(grade(spec, [...chainRunOrder(cfg)].reverse()).pass).toBe(false);
  });

  it("the chain's token ledger beats the mega-prompt", () => {
    expect(chainTotalTokens(cfg)).toBe(1000);
    expect(cfg.megaPromptTokens).toBe(1400);
    expect(chainTotalTokens(cfg)).toBeLessThan(cfg.megaPromptTokens as number);
  });

  it("the bench's seeded starting order is a derangement of the run order", () => {
    const start = initialChainOrder(cfg, "w2-l7");
    expect([...start].sort()).toEqual([...chainRunOrder(cfg)].sort());
    expect(start).not.toEqual(chainRunOrder(cfg));
    expect(initialChainOrder(cfg, "w2-l7")).toEqual(start); // deterministic
  });
});

/* ------------------------------------------------------------------ */
/* W2-L8 — experiment-bench (numeric: 15 failures)                     */
/* ------------------------------------------------------------------ */

describe("W2-L8 contract (experiment-bench)", () => {
  const level = loadLevel(W2, "08-evaluating-prompts.json");
  const spec = level.challenge.grader as GraderSpec;
  const { runs, testSetSize, frozen } = parseExperimentBench(level.lab.config as Record<string, unknown>);

  it("the scoreboard's failure total is the grader target", () => {
    expect(runs).toHaveLength(2);
    for (const r of runs) expect(r.passes + r.failures).toBe(r.totalCases);
    const totals = experimentTotals(runs);
    expect(totals.totalFailures).toBe(15);
    expect(totals.failuresByRun).toEqual({ "prompt-a": 9, "prompt-b": 6 });
    expect(grade(spec, totals.totalFailures).pass).toBe(true);
    expect(grade(spec, 9).pass).toBe(false);
  });

  it("the test set is the frozen 30 the concept teaches", () => {
    expect(testSetSize).toBe(30);
    expect(frozen).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* W2 boss — extractor-inspection (set-match, minRecall 0.8)           */
/* ------------------------------------------------------------------ */

describe("W2 boss contract (extractor-inspection)", () => {
  const level = loadLevel(W2, "boss.json");
  const spec = level.challenge.grader as GraderSpec;
  const config = level.lab.config as Record<string, unknown>;
  const faults = parseInspectionFaults(config);
  const allIds = faults.map((f) => f.id);

  it("the artefact carries exactly the five graded faults — no decoys", () => {
    expect(level.lab.labType).toBe("prompt-builder");
    expect(allIds).toEqual([
      "fault-vague-spec",
      "fault-zero-shot-drift",
      "fault-prose-output",
      "fault-obeyed-invoice-note",
      "fault-single-pass-totals",
    ]);
    expect(flattenPipelineState(config).map((s) => s.key)).toEqual([
      "currentPrompt",
      "evalDashboard",
      "extractionLog",
      "invoiceSample",
      "operator",
      "outputSample",
    ]);
  });

  it("the invoice on the artefact is honest; the extraction log is the planted error", () => {
    const state = config.pipelineState as Record<string, Record<string, unknown>>;
    const invoice = state.invoiceSample as unknown as {
      lines: { qty: number; unitPrice: number; lineTotal: number }[];
      subtotal: number;
      tax: number;
      taxRatePct: number;
      total: number;
    };
    for (const line of invoice.lines) {
      expect(line.qty * line.unitPrice).toBeCloseTo(line.lineTotal);
    }
    const subtotal = invoice.lines.reduce((a, l) => a + l.lineTotal, 0);
    expect(subtotal).toBeCloseTo(invoice.subtotal);
    expect(subtotal * (invoice.taxRatePct / 100)).toBeCloseTo(invoice.tax);
    expect(invoice.subtotal + invoice.tax).toBeCloseTo(invoice.total);
    const log = state.extractionLog as unknown as { recordedLineTotals: number[] };
    // The log's first recorded line total (44) contradicts the invoice (42) —
    // the single-pass-totals fault made visible in the numbers.
    expect(log.recordedLineTotals[0]).not.toBe(invoice.lines[0].lineTotal);
    expect(log.recordedLineTotals[1]).toBe(invoice.lines[1].lineTotal);
  });

  it("naming all five passes at full score; four passes at 0.8", () => {
    const full = grade(spec, orderSelection(faults, allIds));
    expect(full.pass).toBe(true);
    expect(full.score01).toBe(1);
    const four = grade(spec, orderSelection(faults, allIds.slice(0, 4)));
    expect(four.pass).toBe(true);
    expect(four.score01).toBeCloseTo(0.8);
  });

  it("an invented fault or an empty selection fails", () => {
    expect(grade(spec, [...allIds, "fault-not-on-the-artefact"]).pass).toBe(false);
    expect(grade(spec, []).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L1 — word-pins (numeric: harbour cosine 0.96)                    */
/* ------------------------------------------------------------------ */

describe("W3-L1 contract (word-pins)", () => {
  const level = loadLevel(W3, "01-what-an-embedding-is.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseWordPins(level.lab.config as Record<string, unknown>);

  it("every declared cosine recomputes from the config's own vectors", () => {
    expect(level.lab.labType).toBe("embedding-map");
    expect(cfg.pins).toHaveLength(4);
    for (const pin of cfg.pins) {
      expect(pin.declaredCosine).not.toBeNull();
      expect(cosine(cfg.queryVector, pin.vector)).toBeCloseTo(pin.declaredCosine as number, 2);
    }
  });

  it("the harbour pin's computed cosine is the grader target", () => {
    const harbour = cfg.pins.find((p) => p.label === "harbour");
    expect(harbour).toBeDefined();
    const value = cosine(cfg.queryVector, harbour?.vector as [number, number]);
    expect(value).toBeCloseTo(0.96, 2);
    expect(grade(spec, value).pass).toBe(true);
    expect(grade(spec, 0).pass).toBe(false);
  });

  it("stretching a pin changes its length, never its cosine", () => {
    const harbour = cfg.pins[0];
    expect(cosine(cfg.queryVector, scaleVec(harbour.vector, 2))).toBeCloseTo(
      cosine(cfg.queryVector, harbour.vector),
      10,
    );
  });
});

/* ------------------------------------------------------------------ */
/* W3-L2 — finder-comparison (set-match: the two keyword winners)      */
/* ------------------------------------------------------------------ */

describe("W3-L2 contract (finder-comparison)", () => {
  const level = loadLevel(W3, "02-semantic-vs-keyword-search.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseFinderComparison(level.lab.config as Record<string, unknown>);

  it("the shared-word count recomputes from the pair's own text", () => {
    expect(cfg.paraphrasePair).not.toBeNull();
    const shared = sharedContentWords(cfg.paraphrasePair?.query as string, cfg.paraphrasePair?.document as string);
    expect(shared).toEqual(["gull", "island"]);
    expect(shared).toEqual(cfg.paraphrasePair?.declaredShared);
    expect(cfg.paraphrasePair?.declaredCount).toBe(2);
  });

  it("the keyword winners are exactly the grader's expected set", () => {
    expect(keywordWinners(cfg)).toEqual(["query-clause-number", "query-error-code"]);
    expect(grade(spec, keywordWinners(cfg)).pass).toBe(true);
    expect(grade(spec, cfg.challengeQueries.map((q) => q.id)).pass).toBe(false);
    expect(grade(spec, ["query-boat-time", "query-car-cost"]).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L3 — siamese-pairs (numeric: 1,999,000 pairs)                    */
/* ------------------------------------------------------------------ */

describe("W3-L3 contract (siamese-pairs)", () => {
  const level = loadLevel(W3, "03-sentence-embeddings-sbert.json");
  const spec = level.challenge.grader as GraderSpec;
  const benchmark = parseBenchmark(level.lab.config as Record<string, unknown>);

  it("the ledger's pair counts are the n(n−1)/2 formula, computed", () => {
    expect(benchmark).not.toBeNull();
    expect(benchmark?.sentences).toBe(10000);
    expect(pairCount(10000)).toBe(49995000);
    expect(pairCount(10000)).toBe(benchmark?.crossEncoderPairs);
    expect(pairCount(2000)).toBe(1999000);
    expect(grade(spec, pairCount(2000)).pass).toBe(true);
    expect(grade(spec, 2000 * 2000).pass).toBe(false);
  });

  it("training pulls the paraphrase together and pushes the stranger apart", () => {
    const start = siameseCosines(0);
    const end = siameseCosines(6);
    expect(end.paraphrase).toBeGreaterThan(start.paraphrase);
    expect(end.unrelated).toBeLessThan(start.unrelated);
    expect(end.paraphrase).toBeGreaterThan(0.9);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L4 — chunking-strategies (numeric: 1400 tokens indexed)          */
/* ------------------------------------------------------------------ */

describe("W3-L4 contract (chunking-strategies)", () => {
  const level = loadLevel(W3, "04-chunking.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseChunking(level.lab.config as Record<string, unknown>);

  it("computed answerable counts reproduce every declared count", () => {
    expect(cfg.strategies).toHaveLength(3);
    for (const s of cfg.strategies) {
      expect(answerableCount(s, cfg.questionPairs)).toBe(s.declaredAnswerable);
    }
    expect(cfg.strategies.map((s) => answerableCount(s, cfg.questionPairs))).toEqual([3, 4, 4]);
  });

  it("the overlap patch at the taught settings indexes exactly 1400 tokens", () => {
    const priced = overlapIndex(cfg.documentTokens, 500, 100);
    expect(priced.starts).toEqual([0, 400, 800]);
    expect(priced.totalIndexed).toBe(1400);
    expect(grade(spec, priced.totalIndexed).pass).toBe(true);
    expect(grade(spec, cfg.documentTokens).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L5 — ann-recall (numeric: recall@5 = 0.6)                        */
/* ------------------------------------------------------------------ */

describe("W3-L5 contract (ann-recall)", () => {
  const level = loadLevel(W3, "05-indexing-and-ann-search.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseAnn(level.lab.config as Record<string, unknown>);

  it("the config's own approximate catch scores exactly the target", () => {
    const recall = recallAtK(cfg.exactTop5, cfg.annReturned, 5);
    expect(recall).toBeCloseTo(0.6);
    expect(grade(spec, recall).pass).toBe(true);
    expect(grade(spec, 1).pass).toBe(false);
  });

  it("the effort dial buys recall back monotonically", () => {
    expect(recallAtK(cfg.exactTop5, annLift(cfg, 1), 5)).toBeCloseTo(0.6);
    expect(recallAtK(cfg.exactTop5, annLift(cfg, 2), 5)).toBeCloseTo(0.8);
    expect(recallAtK(cfg.exactTop5, annLift(cfg, 3), 5)).toBeCloseTo(1);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L6 — rag-pipeline (sequence-match: the five stages)              */
/* ------------------------------------------------------------------ */

describe("W3-L6 contract (rag-pipeline)", () => {
  const level = loadLevel(W3, "06-rag-pipeline-end-to-end.json");
  const spec = level.challenge.grader as GraderSpec;
  const stages = parseStages(level.lab.config as Record<string, unknown>);

  it("the config's stage order is the grader's expected sequence", () => {
    expect(stages).toEqual([
      "embed the question",
      "search the index",
      "assemble the prompt from the retrieved scrolls",
      "generate the answer",
      "cite the spans the answer rests on",
    ]);
    expect(grade(spec, stages).pass).toBe(true);
    expect(grade(spec, [...stages].reverse()).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L7 — rerank-and-rewrite (numeric: precision@5 = 0.8)             */
/* ------------------------------------------------------------------ */

describe("W3-L7 contract (rerank-and-rewrite)", () => {
  const level = loadLevel(W3, "07-reranking-hyde-query-rewriting.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseRerank(level.lab.config as Record<string, unknown>);

  it("computed precisions reproduce both declared readouts", () => {
    expect(precisionAtK(cfg.before.top5, 5)).toBeCloseTo(0.4);
    expect(precisionAtK(cfg.before.top5, 5)).toBeCloseTo(cfg.before.declaredPrecision as number);
    expect(precisionAtK(cfg.after.top5, 5)).toBeCloseTo(0.8);
    expect(precisionAtK(cfg.after.top5, 5)).toBeCloseTo(cfg.after.declaredPrecision as number);
    expect(grade(spec, precisionAtK(cfg.after.top5, 5)).pass).toBe(true);
    expect(grade(spec, precisionAtK(cfg.before.top5, 5)).pass).toBe(false);
  });

  it("the Lens promotes relevant scrolls the Crane buried and demotes the noise", () => {
    const beforeIds = cfg.before.top5.map((s) => s.id);
    const afterIds = cfg.after.top5.map((s) => s.id);
    // R3 and R4 sat below the Crane's top 5; the joint re-read lifts them in.
    expect(afterIds).toContain("R3");
    expect(afterIds).toContain("R4");
    expect(beforeIds).not.toContain("R3");
    // The irrelevant X2 and X3 are pushed out of the top 5.
    expect(afterIds).not.toContain("X2");
    expect(afterIds).not.toContain("X3");
    expect(cfg.after.top5.filter((s) => s.relevant)).toHaveLength(4);
  });
});

/* ------------------------------------------------------------------ */
/* W3-L8 — entailment-check (set-match: the three entailed claims)     */
/* ------------------------------------------------------------------ */

describe("W3-L8 contract (entailment-check)", () => {
  const level = loadLevel(W3, "08-grounding-citations-faithfulness.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseEntailment(level.lab.config as Record<string, unknown>);

  it("the entailed set derived from the spans is the grader's expected set", () => {
    expect(cfg.claims).toHaveLength(6);
    expect(entailedClaimIds(cfg)).toEqual(["claim-last-ferry", "claim-vehicle-fare", "claim-charter-term"]);
    expect(grade(spec, entailedClaimIds(cfg)).pass).toBe(true);
    expect(grade(spec, cfg.claims.map((c) => c.id)).pass).toBe(false);
    expect(grade(spec, []).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W3 boss — pipeline-inspection (set-match, minRecall 0.8)            */
/* ------------------------------------------------------------------ */

describe("W3 boss contract (pipeline-inspection)", () => {
  const level = loadLevel(W3, "boss.json");
  const spec = level.challenge.grader as GraderSpec;
  const config = level.lab.config as Record<string, unknown>;
  const faults = parseInspectionFaults(config);
  const allIds = faults.map((f) => f.id);

  it("the artefact carries exactly the five graded faults", () => {
    expect(level.lab.labType).toBe("pipeline-debug");
    expect(allIds).toEqual([
      "fault-mixed-embedding-models",
      "fault-giant-chunks",
      "fault-missing-reranker",
      "fault-context-flood",
      "fault-phantom-citations",
    ]);
  });

  it("the plant's own gauges are internally consistent", () => {
    const state = config.pipelineState as Record<string, unknown>;
    const metrics = state.metrics as Record<string, number>;
    // promptTokensPerQuery must equal topK × chunkSizeTokens: 8 × 4000.
    expect(metrics.promptTokensPerQuery).toBe(
      (state.topK as number) * (state.chunkSizeTokens as number),
    );
    expect(metrics.promptTokensPerQuery).toBe(32000);
    // The evidence for the faults is on the artefact: mismatched models,
    // reranker disabled, giant chunks.
    expect(state.indexEmbeddingModel).toContain("768");
    expect(state.queryEncoder).toContain("384");
    expect(state.reranker).toBe("disabled");
    expect(state.chunkSizeTokens).toBe(4000);
    expect(flattenPipelineState(config).length).toBeGreaterThan(0);
  });

  it("naming all five passes at full score; four passes at 0.8", () => {
    const full = grade(spec, orderSelection(faults, allIds));
    expect(full.pass).toBe(true);
    expect(full.score01).toBe(1);
    const four = grade(spec, orderSelection(faults, allIds.slice(0, 4)));
    expect(four.pass).toBe(true);
    expect(four.score01).toBeCloseTo(0.8);
  });

  it("an invented fault or an empty selection fails", () => {
    expect(grade(spec, [...allIds, "fault-not-on-the-artefact"]).pass).toBe(false);
    expect(grade(spec, []).pass).toBe(false);
  });
});
