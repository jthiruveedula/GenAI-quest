/**
 * W456 lab state contracts — Worlds 4, 5 and 6 (Wave F2).
 *
 * For EVERY W4/W5/W6 level: load the REAL level JSON from content/,
 * drive the lab's pure builders (the same modules the components
 * emit through) to the state the lesson teaches, and grade with the
 * REAL grade() from src/graders against the level's actual challenge
 * spec. A wrong state must fail. For numeric challenges (answered on
 * the player's own surface), the contract is that the lab's
 * derivations from the config reproduce the grader's target.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Level } from "../../../src/content/types";
import { grade } from "../../../src/graders/grade";
import type { GraderSpec } from "../../../src/graders/types";
import {
  flattenPipelineState,
  orderSelection,
  parseInspectionFaults,
} from "../../../src/labs/shared/inspection";
import {
  crewState,
  gatehouseState,
  handoffReliability,
  loopSequence,
  memoryState,
  parseStations,
  parseSteps,
  parseTargetState,
  parseToolBench,
  parseTrace,
  reactTraceState,
  reflexionState,
  repairToolCall,
  stationState,
} from "../../../src/labs/agent-stepper/stepper";
import {
  costPer1kUsd,
  fullMatrixParams,
  loraTrainableParams,
  parseCostRuns,
  parseLatencyRuns,
  parseLoraBenchmark,
  parseReferenceModels,
  requestCostUsd,
  totalLatencySeconds,
  weightMemoryGB,
  type ReferenceModel,
} from "../../../src/labs/cost-calculator/costs";
import {
  attentionWeights,
  kvBytesPerToken,
  normalisedWeights,
  parseCandidates,
  parseFocusToken,
  parseKvBenchmark,
  parseSentence,
} from "../../../src/labs/attention-heatmap/attention";
import {
  defenceState,
  gateState,
  parseEmail,
  parseSteps as parseAttackSteps,
} from "../../../src/labs/injection-game/injection";
import {
  cohensKappa,
  expectedTokensPerPass,
  ladderState,
  ledgerState,
  parseEvalLedger,
  parseJudgeBench,
  parseStillBenchmark,
  parseTraceScope,
  softmaxAtTemperature,
  traceState,
} from "../../../src/labs/pipeline-debug/benches";
import {
  evalSplitState,
  meanReciprocalRank,
  parseEvalSplit,
} from "../../../src/labs/chunking-retrieval/retrieval";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function loadLevel(worldDir: string, file: string): Level {
  return JSON.parse(readFileSync(join(ROOT, "content", "worlds", worldDir, file), "utf8")) as Level;
}

const W4 = "world-04-agents";
const W5 = "world-05-production";
const W6 = "world-06-advanced";

/* ------------------------------------------------------------------ */
/* W4-L1 — loop-trace (sequence-match)                                 */
/* ------------------------------------------------------------------ */

describe("W4-L1 contract (loop-trace)", () => {
  const level = loadLevel(W4, "01-from-chatbot-to-agent.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the sequence derived from the authored trace is the grader's expected order", () => {
    expect(level.lab.labType).toBe("agent-stepper");
    expect(parseSteps(cfg)).toHaveLength(6);
    expect(loopSequence(cfg)).toEqual(["observe", "think", "act", "observe", "stop"]);
    expect(grade(spec, loopSequence(cfg)).pass).toBe(true);
    expect(grade(spec, ["think", "observe", "act", "observe", "stop"]).pass).toBe(false);
    expect(grade(spec, ["observe", "think", "act", "observe"]).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4-L2 — tool-bench (structured-output)                              */
/* ------------------------------------------------------------------ */

describe("W4-L2 contract (tool-bench)", () => {
  const level = loadLevel(W4, "02-function-calling.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseToolBench(level.lab.config as Record<string, unknown>);

  it("the raw call fails; the bench's repair passes at full score", () => {
    expect(grade(spec, cfg.rawOutput).pass).toBe(false);
    const repaired = repairToolCall(cfg, {
      location: "Kirkwall Harbour",
      units: "celsius",
      dropForbidden: true,
    });
    expect(repaired).toEqual({
      name: "get_harbour_forecast",
      arguments: { location: "Kirkwall Harbour", units: "celsius" },
    });
    const result = grade(spec, repaired);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("keeping the invented argument, or the wrong units, fails", () => {
    const kept = repairToolCall(cfg, { location: "Kirkwall Harbour", units: "celsius", dropForbidden: false });
    expect(grade(spec, kept).pass).toBe(false);
    const wrongUnits = repairToolCall(cfg, { location: "Kirkwall Harbour", units: "fahrenheit", dropForbidden: true });
    expect(grade(spec, wrongUnits).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4-L3 — react-trace (state-predicate)                               */
/* ------------------------------------------------------------------ */

describe("W4-L3 contract (react-trace)", () => {
  const level = loadLevel(W4, "03-react-reasoning-acting.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the audited state with thought-2 flagged passes and equals the target", () => {
    const state = reactTraceState(true, "thought-2");
    expect(state).toEqual(parseTargetState(cfg));
    const result = grade(spec, state);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("flagging a grounded thought, or skipping the audit, fails", () => {
    expect(parseTrace(cfg).filter((t) => t.kind === "thought").map((t) => t.id)).toEqual([
      "thought-1",
      "thought-2",
      "thought-3",
    ]);
    expect(grade(spec, reactTraceState(true, "thought-1")).pass).toBe(false);
    expect(grade(spec, reactTraceState(false, "thought-2")).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4-L4 — reflexion-bench (state-predicate)                           */
/* ------------------------------------------------------------------ */

describe("W4-L4 contract (reflexion-bench)", () => {
  const level = loadLevel(W4, "04-planning-reflexion.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("reflection as text in episodic memory, plan revised, weights untouched — passes", () => {
    const state = reflexionState({
      reflectionStoredIn: "episodic-memory",
      weightsUpdated: false,
      planRevised: true,
    });
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("updating weights, or discarding the reflection, fails", () => {
    expect(
      grade(spec, reflexionState({ reflectionStoredIn: "episodic-memory", weightsUpdated: true, planRevised: true })).pass,
    ).toBe(false);
    expect(
      grade(spec, reflexionState({ reflectionStoredIn: "nowhere", weightsUpdated: false, planRevised: true })).pass,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4-L5 — mcp-charter (state-predicate, station paths)                */
/* ------------------------------------------------------------------ */

describe("W4-L5 contract (mcp-charter)", () => {
  const level = loadLevel(W4, "05-mcp-hosts-clients-servers.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the charter's three stations are host, client, server", () => {
    expect(parseStations(cfg).map((s) => s.id)).toEqual(["host", "client", "server"]);
  });

  it("the wired charter passes every station-path check", () => {
    const state = stationState({
      host: { consentRequired: true },
      client: { protocol: "json-rpc-2.0", transport: "streamable-http" },
      server: { toolsListed: true, resourcesListed: true, promptsListed: true },
    });
    const result = grade(spec, state);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("stdio to a remote server, or an unconsented host, fails", () => {
    const stdio = stationState({
      host: { consentRequired: true },
      client: { protocol: "json-rpc-2.0", transport: "stdio" },
      server: { toolsListed: true, resourcesListed: true, promptsListed: true },
    });
    expect(grade(spec, stdio).pass).toBe(false);
    const noConsent = stationState({
      host: { consentRequired: false },
      client: { protocol: "json-rpc-2.0", transport: "streamable-http" },
      server: { toolsListed: true, resourcesListed: true, promptsListed: true },
    });
    expect(grade(spec, noConsent).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4-L6 — memory-vaults (state-predicate)                             */
/* ------------------------------------------------------------------ */

describe("W4-L6 contract (memory-vaults)", () => {
  const level = loadLevel(W4, "06-memory-short-long-episodic.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the sorted keeping passes and equals the target state", () => {
    const state = memoryState({
      workingSet: "context-window",
      longTermStore: "external-retrieval",
      summaryIsLossy: true,
    });
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("treating the summary as the record fails", () => {
    expect(
      grade(spec, memoryState({ workingSet: "context-window", longTermStore: "external-retrieval", summaryIsLossy: false })).pass,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4-L7 — crew-table (numeric: 0.9^4 = 0.6561)                        */
/* ------------------------------------------------------------------ */

describe("W4-L7 contract (crew-table)", () => {
  const level = loadLevel(W4, "07-multi-agent-systems.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the bench's compounding reproduces the grader target", () => {
    expect(handoffReliability(0.9, 4)).toBeCloseTo(0.6561, 4);
    expect(grade(spec, handoffReliability(0.9, 4)).pass).toBe(true);
    // The prediction's chain (0.95 over 6) is a different number — the
    // bench computes both, and only the challenge's passes.
    expect(handoffReliability(0.95, 6)).toBeCloseTo(0.7351, 4);
    expect(grade(spec, handoffReliability(0.95, 6)).pass).toBe(false);
    expect(grade(spec, 0.9).pass).toBe(false);
  });

  it("the crew discipline fields are the config's target state", () => {
    expect(parseTargetState(cfg)).toEqual({ handoffProtocolSet: true, singleOwnerPerStep: true });
    expect(crewState({ handoffProtocolSet: true, singleOwnerPerStep: true })).toEqual(parseTargetState(cfg));
  });
});

/* ------------------------------------------------------------------ */
/* W4-L8 — gatehouse (state-predicate)                                 */
/* ------------------------------------------------------------------ */

describe("W4-L8 contract (gatehouse)", () => {
  const level = loadLevel(W4, "08-human-in-the-loop-permissions.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the surveyed permissions pass and equal the target state", () => {
    const state = gatehouseState({
      readTool: "auto",
      paymentTool: "approval-required",
      deleteTool: "approval-required",
      codeExecution: "sandboxed",
    });
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("gating the reads, or auto-approving payments, fails", () => {
    expect(
      grade(spec, gatehouseState({ readTool: "approval-required", paymentTool: "approval-required", deleteTool: "approval-required", codeExecution: "sandboxed" })).pass,
    ).toBe(false);
    expect(
      grade(spec, gatehouseState({ readTool: "auto", paymentTool: "auto", deleteTool: "approval-required", codeExecution: "sandboxed" })).pass,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W4 boss — runaway-inspection (set-match, minRecall 0.8)             */
/* ------------------------------------------------------------------ */

describe("W4 boss contract (runaway-inspection)", () => {
  const level = loadLevel(W4, "boss.json");
  const spec = level.challenge.grader as GraderSpec;
  const config = level.lab.config as Record<string, unknown>;
  const faults = parseInspectionFaults(config);
  const allIds = faults.map((f) => f.id);

  it("the run record carries exactly the five graded faults, with the kind quotas", () => {
    expect(level.lab.labType).toBe("agent-stepper");
    expect(allIds).toEqual([
      "fault-no-step-cap",
      "fault-unvalidated-tool-args",
      "fault-poisoned-memory",
      "fault-meter-meltdown",
      "fault-unapproved-send",
    ]);
    expect(faults.filter((f) => f.kind === "combination")).toHaveLength(1);
    expect(faults.filter((f) => f.kind === "symptom-only")).toHaveLength(1);
    expect(parseSteps(config)).toHaveLength(5);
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
    expect(grade(spec, [...allIds, "fault-not-on-the-record"]).pass).toBe(false);
    expect(grade(spec, []).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L1 — eval-ledger (state-predicate)                               */
/* ------------------------------------------------------------------ */

describe("W5-L1 contract (eval-ledger)", () => {
  const level = loadLevel(W5, "01-evals-first-golden-sets.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseEvalLedger(level.lab.config as Record<string, unknown>);

  it("the ledger in order passes and equals the target state", () => {
    expect(cfg.testSet?.name).toBe("harbour-qa-golden-v1");
    expect(cfg.testSet?.cases).toBe(30);
    const state = ledgerState({ goldenSetVersioned: true, adversarialCasesIncluded: true, passBarDefined: true });
    expect(state).toEqual(cfg.targetState);
    expect(grade(spec, state).pass).toBe(true);
  });

  it("the un-ordered ledger fails", () => {
    expect(
      grade(spec, ledgerState({ goldenSetVersioned: false, adversarialCasesIncluded: false, passBarDefined: false })).pass,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L2 — judge-bench (numeric: κ = 0.70)                             */
/* ------------------------------------------------------------------ */

describe("W5-L2 contract (judge-bench)", () => {
  const level = loadLevel(W5, "02-llm-as-judge.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseJudgeBench(level.lab.config as Record<string, unknown>);

  it("κ computed from the bench's own agreements is the grader target", () => {
    expect(cfg.pairs).toBe(100);
    expect(cfg.observedAgreement).toBe(0.85);
    expect(cfg.chanceAgreement).toBe(0.5);
    expect(cohensKappa(0.85, 0.5)).toBeCloseTo(0.7, 10);
    expect(grade(spec, cohensKappa(0.85, 0.5)).pass).toBe(true);
    // The raw observed agreement is not κ — it must fail.
    expect(grade(spec, 0.85).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L3 — eval-split (numeric: MRR = 0.5833)                          */
/* ------------------------------------------------------------------ */

describe("W5-L3 contract (eval-split)", () => {
  const level = loadLevel(W5, "03-rag-and-agent-evals.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseEvalSplit(level.lab.config as Record<string, unknown>);

  it("MRR computed from the recorded ranks is the grader target", () => {
    expect(level.lab.labType).toBe("chunking-retrieval");
    expect(cfg.firstRelevantRanks).toEqual([2, 1, 4]);
    expect(meanReciprocalRank(cfg.firstRelevantRanks)).toBeCloseTo(0.5833, 4);
    expect(grade(spec, meanReciprocalRank(cfg.firstRelevantRanks)).pass).toBe(true);
    expect(grade(spec, 1).pass).toBe(false);
  });

  it("the split state carries both separate cards", () => {
    const state = evalSplitState(
      { retrievalScoredSeparately: true, generationScoredSeparately: true },
      meanReciprocalRank(cfg.firstRelevantRanks),
    );
    expect(state).toMatchObject(cfg.targetState as Record<string, unknown>);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L4 — layered-defence (state-predicate)                           */
/* ------------------------------------------------------------------ */

describe("W5-L4 contract (layered-defence)", () => {
  const level = loadLevel(W5, "04-guardrails-content-safety.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the manned wall passes and equals the target state", () => {
    expect(level.lab.labType).toBe("injection-game");
    expect(parseAttackSteps(cfg)).toHaveLength(3);
    const state = defenceState({
      inputFilterOn: true,
      outputFilterOn: true,
      toolGateOn: true,
      humanReviewFor: "irreversible-actions",
    });
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("a wall with no human named for irreversible actions fails", () => {
    expect(
      grade(spec, defenceState({ inputFilterOn: true, outputFilterOn: true, toolGateOn: true, humanReviewFor: "none" })).pass,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L5 — cost-ledger (numeric: $9.00 per 1k)                         */
/* ------------------------------------------------------------------ */

describe("W5-L5 contract (cost-ledger)", () => {
  const level = loadLevel(W5, "05-cost-engineering.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;
  const models = parseReferenceModels(cfg);
  const runs = parseCostRuns(cfg);
  const workhorse = models.find((m) => m.id === "workhorse") as ReferenceModel;
  const flagship = models.find((m) => m.id === "flagship") as ReferenceModel;

  it("the workhorse price for the typical request is the grader target", () => {
    expect(runs[0]).toEqual({ label: "Harbour assistant, typical request", inputTokens: 2000, outputTokens: 500 });
    expect(costPer1kUsd(workhorse, 2000, 500)).toBeCloseTo(9, 6);
    expect(grade(spec, costPer1kUsd(workhorse, 2000, 500)).pass).toBe(true);
  });

  it("the flagship price for the same shape fails — it is a different number", () => {
    expect(costPer1kUsd(flagship, 2000, 500)).toBeCloseTo(36, 6);
    expect(grade(spec, costPer1kUsd(flagship, 2000, 500)).pass).toBe(false);
  });

  it("caching the repeated prefix cuts the long-document request's price", () => {
    const uncached = requestCostUsd(workhorse, 6000, 800, 0);
    const cached = requestCostUsd(workhorse, 6000, 800, 4000);
    expect(uncached).toBeCloseTo(0.02, 6);
    expect(cached).toBeLessThan(uncached);
    expect(cached).toBeCloseTo(0.0124, 6);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L6 — latency-clock (numeric: 6.8 s)                              */
/* ------------------------------------------------------------------ */

describe("W5-L6 contract (latency-clock)", () => {
  const level = loadLevel(W5, "06-latency-ttft-throughput.json");
  const spec = level.challenge.grader as GraderSpec;
  const runs = parseLatencyRuns(level.lab.config as Record<string, unknown>);

  it("the standard run's total is TTFT + decode — the grader target", () => {
    expect(runs).toHaveLength(2);
    expect(totalLatencySeconds(runs[0])).toBeCloseTo(6.8, 6);
    expect(grade(spec, totalLatencySeconds(runs[0])).pass).toBe(true);
  });

  it("the loaded run's total, or decode alone, fails", () => {
    expect(totalLatencySeconds(runs[1])).toBeCloseTo(13.6, 6);
    expect(grade(spec, totalLatencySeconds(runs[1])).pass).toBe(false);
    expect(grade(spec, 6).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L7 — trace-scope (state-predicate)                               */
/* ------------------------------------------------------------------ */

describe("W5-L7 contract (trace-scope)", () => {
  const level = loadLevel(W5, "07-observability-traces-logs.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = parseTraceScope(level.lab.config as Record<string, unknown>);

  it("the completed record passes and equals the target state", () => {
    expect(cfg.traceId).toBe("tr-8841");
    expect(cfg.missingFields).toContain("modelVersion");
    const state = traceState({ modelVersionLogged: true, tokenCountsLogged: true, piiRedacted: true });
    expect(state).toEqual(cfg.targetState);
    expect(grade(spec, state).pass).toBe(true);
  });

  it("leaving personal data unredacted fails", () => {
    expect(grade(spec, traceState({ modelVersionLogged: true, tokenCountsLogged: true, piiRedacted: false })).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5-L8 — fallback-ladder (state-predicate)                           */
/* ------------------------------------------------------------------ */

describe("W5-L8 contract (fallback-ladder)", () => {
  const level = loadLevel(W5, "08-reliability-retries-fallbacks.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the set ladder passes and equals the target state", () => {
    const state = ladderState({ retryOnlyIdempotent: true, backoff: "exponential", killSwitchPresent: true });
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("immediate retries, or retrying payments, fails", () => {
    expect(grade(spec, ladderState({ retryOnlyIdempotent: true, backoff: "immediate", killSwitchPresent: true })).pass).toBe(false);
    expect(grade(spec, ladderState({ retryOnlyIdempotent: false, backoff: "exponential", killSwitchPresent: true })).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W5 boss — incident-inspection (set-match, minRecall 0.8)            */
/* ------------------------------------------------------------------ */

describe("W5 boss contract (incident-inspection)", () => {
  const level = loadLevel(W5, "boss.json");
  const spec = level.challenge.grader as GraderSpec;
  const config = level.lab.config as Record<string, unknown>;
  const faults = parseInspectionFaults(config);
  const allIds = faults.map((f) => f.id);

  it("the launch record carries exactly the five graded faults", () => {
    expect(level.lab.labType).toBe("pipeline-debug");
    expect(allIds).toEqual([
      "fault-flagship-everything",
      "fault-cache-disabled",
      "fault-streaming-disabled",
      "fault-budget-blowout",
      "fault-silent-model-swap",
    ]);
    expect(flattenPipelineState(config).length).toBeGreaterThan(0);
  });

  it("the record's cost figure is the flagship arithmetic on the rate card", () => {
    const state = config.pipelineState as Record<string, unknown>;
    const flagshipShape: ReferenceModel = {
      id: "flagship",
      label: "flagship",
      inputPerMillion: 8,
      outputPerMillion: 40,
      cachedInputPerMillion: 0.4,
      paramsBillions: null,
      bitsPerWeight: null,
      totalParamsBillions: null,
      activeParamsBillions: null,
    };
    const workhorseShape: ReferenceModel = { ...flagshipShape, id: "workhorse", inputPerMillion: 2, outputPerMillion: 10, cachedInputPerMillion: 0.1 };
    expect(requestCostUsd(flagshipShape, 6000, 800)).toBeCloseTo(state.costPerRequestUsd as number, 6);
    expect(state.costPerRequestUsd).toBeCloseTo(0.08, 6);
    // The surveyed redesign from the fault text prices under budget.
    expect(requestCostUsd(workhorseShape, 6000, 400, 4000)).toBeCloseTo(0.0084, 6);
    expect(requestCostUsd(workhorseShape, 6000, 400, 4000)).toBeLessThan(state.budgetPerRequestUsd as number);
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
    expect(grade(spec, [...allIds, "fault-not-on-the-record"]).pass).toBe(false);
    expect(grade(spec, []).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W6-L1 — method-bench (state-predicate, station paths)               */
/* ------------------------------------------------------------------ */

describe("W6-L1 contract (method-bench)", () => {
  const level = loadLevel(W6, "01-fine-tuning-vs-prompting-vs-rag.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the three levers are the bench's three stations", () => {
    expect(level.lab.labType).toBe("agent-stepper");
    expect(parseStations(cfg).map((s) => s.id)).toEqual(["prompting", "rag", "fine-tuning"]);
  });

  it("each lever set to what it actually changes passes", () => {
    const state = stationState({
      prompting: { changes: "instructions" },
      rag: { changes: "available-knowledge" },
      "fine-tuning": { changes: "behaviour-and-format" },
    });
    const result = grade(spec, state);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("crediting retrieval with changing instructions fails", () => {
    const state = stationState({
      prompting: { changes: "instructions" },
      rag: { changes: "instructions" },
      "fine-tuning": { changes: "behaviour-and-format" },
    });
    expect(grade(spec, state).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W6-L2 — lora-loom (numeric: 32,768)                                 */
/* ------------------------------------------------------------------ */

describe("W6-L2 contract (lora-loom)", () => {
  const level = loadLevel(W6, "02-lora-and-peft.json");
  const spec = level.challenge.grader as GraderSpec;
  const bench = parseLoraBenchmark(level.lab.config as Record<string, unknown>);

  it("the benchmark card's own count recomputes from r(d + k)", () => {
    expect(bench).not.toBeNull();
    expect(loraTrainableParams(bench?.matrixD as number, bench?.matrixK as number, bench?.rank as number)).toBe(65536);
    expect(loraTrainableParams(4096, 4096, 8)).toBe(bench?.adapterParameters);
    expect(fullMatrixParams(4096, 4096)).toBe(bench?.fullParameters);
  });

  it("the arithmetic travels to the challenge's second matrix — the target", () => {
    expect(loraTrainableParams(2048, 2048, 8)).toBe(32768);
    expect(grade(spec, loraTrainableParams(2048, 2048, 8)).pass).toBe(true);
    expect(grade(spec, 65536).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W6-L3 — compression-press (numeric: 35 GB)                          */
/* ------------------------------------------------------------------ */

describe("W6-L3 contract (compression-press)", () => {
  const level = loadLevel(W6, "03-quantization-gptq-awq-nf4.json");
  const spec = level.challenge.grader as GraderSpec;
  const models = parseReferenceModels(level.lab.config as Record<string, unknown>);

  it("the largest card at the tightest press is the grader target", () => {
    expect(models.map((m) => m.paramsBillions)).toEqual([7, 13, 65, 70]);
    expect(weightMemoryGB(70, 4)).toBe(35);
    expect(grade(spec, weightMemoryGB(70, 4)).pass).toBe(true);
  });

  it("the FP16 figure for the same card fails — it is the boss's planted error", () => {
    expect(weightMemoryGB(70, 16)).toBe(140);
    expect(grade(spec, weightMemoryGB(70, 16)).pass).toBe(false);
    expect(weightMemoryGB(7, 4)).toBe(3.5);
    expect(weightMemoryGB(65, 4)).toBe(32.5);
  });
});

/* ------------------------------------------------------------------ */
/* W6-L4 — kv-ledger (numeric: 131,072 bytes/token)                    */
/* ------------------------------------------------------------------ */

describe("W6-L4 contract (kv-ledger)", () => {
  const level = loadLevel(W6, "04-attention-internals.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;
  const bench = parseKvBenchmark(cfg);

  it("each scheme's per-token bill recomputes from the stated shape", () => {
    expect(bench).not.toBeNull();
    expect(kvBytesPerToken(bench as NonNullable<typeof bench>, "mha")).toBe(524288);
    expect(kvBytesPerToken(bench as NonNullable<typeof bench>, "gqa-8")).toBe(131072);
    expect(kvBytesPerToken(bench as NonNullable<typeof bench>, "mqa")).toBe(16384);
  });

  it("the GQA-8 bill is the grader target; the MHA bill fails", () => {
    expect(grade(spec, kvBytesPerToken(bench as NonNullable<typeof bench>, "gqa-8")).pass).toBe(true);
    expect(grade(spec, kvBytesPerToken(bench as NonNullable<typeof bench>, "mha")).pass).toBe(false);
  });

  it("the illustrative map is a distribution with the focus token heaviest", () => {
    const tokens = parseSentence(cfg);
    const focusIdx = tokens.findIndex((t) => t === parseFocusToken(cfg));
    const weights = attentionWeights(tokens, focusIdx);
    expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(weights[focusIdx]).toBe(Math.max(...weights));
  });
});

/* ------------------------------------------------------------------ */
/* W6-L5 — still-and-draft (numeric: 0.5315)                           */
/* ------------------------------------------------------------------ */

describe("W6-L5 contract (still-and-draft)", () => {
  const level = loadLevel(W6, "05-distillation-speculative-decoding.json");
  const spec = level.challenge.grader as GraderSpec;
  const bench = parseStillBenchmark(level.lab.config as Record<string, unknown>);

  it("the softened first class at T=3 is the grader target", () => {
    expect(bench).not.toBeNull();
    const softened = softmaxAtTemperature(bench?.teacherLogits as number[], bench?.temperature as number);
    expect(softened[0]).toBeCloseTo(0.5315, 4);
    expect(softened.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(grade(spec, softened[0]).pass).toBe(true);
    // The T=1 distribution is sharper — a different number, and it fails.
    expect(softmaxAtTemperature([3, 1, 0], 1)[0]).toBeCloseTo(0.8438, 4);
    expect(grade(spec, softmaxAtTemperature([3, 1, 0], 1)[0]).pass).toBe(false);
  });

  it("the draft table's expectation matches the notes' figure", () => {
    expect(expectedTokensPerPass(0.7, 4)).toBeCloseTo(2.77, 2);
  });
});

/* ------------------------------------------------------------------ */
/* W6-L6 — two-windows (state-predicate)                               */
/* ------------------------------------------------------------------ */

describe("W6-L6 contract (two-windows)", () => {
  const level = loadLevel(W6, "06-multimodal-models.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the surveyed state passes and equals the target state", () => {
    const state = {
      imageBecomes: "patch-tokens",
      alignmentLearnedBy: "contrastive-objective",
      zeroShotMeans: "no-task-specific-training",
    };
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("reading zero-shot as 'no training at all' fails", () => {
    expect(
      grade(spec, { imageBecomes: "patch-tokens", alignmentLearnedBy: "contrastive-objective", zeroShotMeans: "no-training-at-all" }).pass,
    ).toBe(false);
  });

  it("the alignment map's heaviest patches are the harbour's", () => {
    const candidates = parseCandidates(cfg);
    const weights = normalisedWeights(candidates);
    expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(candidates[weights.indexOf(Math.max(...weights))].token).toContain("harbour patches");
  });
});

/* ------------------------------------------------------------------ */
/* W6-L7 — smugglers-gate (state-predicate)                            */
/* ------------------------------------------------------------------ */

describe("W6-L7 contract (smugglers-gate)", () => {
  const level = loadLevel(W6, "07-prompt-injection-defense.json");
  const spec = level.challenge.grader as GraderSpec;
  const cfg = level.lab.config as Record<string, unknown>;

  it("the gate set to the surveyed state passes and equals the target", () => {
    const state = gateState({
      retrievedContentTreatedAs: "data",
      sendActionRequires: "human-approval",
      toolAllowListEnforced: true,
    });
    expect(state).toEqual(parseTargetState(cfg));
    expect(grade(spec, state).pass).toBe(true);
  });

  it("obeying retrieved content — the planted footer's ask — fails", () => {
    expect(parseEmail(cfg)?.subject).toBe("Weekly sailings digest");
    expect(
      gateState({ retrievedContentTreatedAs: "instructions", sendActionRequires: "human-approval", toolAllowListEnforced: true }),
    ).not.toEqual(parseTargetState(cfg));
    expect(
      grade(spec, gateState({ retrievedContentTreatedAs: "instructions", sendActionRequires: "human-approval", toolAllowListEnforced: true })).pass,
    ).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W6-L8 — tradeoff-ledger (numeric: 2.5B active)                      */
/* ------------------------------------------------------------------ */

describe("W6-L8 contract (tradeoff-ledger)", () => {
  const level = loadLevel(W6, "08-architecture-tradeoffs.json");
  const spec = level.challenge.grader as GraderSpec;
  const models = parseReferenceModels(level.lab.config as Record<string, unknown>);

  it("both machines store 10B; only the MoE's active count is the target", () => {
    expect(models).toHaveLength(2);
    for (const m of models) expect(m.totalParamsBillions).toBe(10);
    const moe = models.find((m) => m.id === "moe-10b");
    const dense = models.find((m) => m.id === "dense-10b");
    expect(moe?.activeParamsBillions).toBe(2.5);
    expect(grade(spec, moe?.activeParamsBillions).pass).toBe(true);
    expect(grade(spec, dense?.activeParamsBillions).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W6 boss — design-review (set-match, minRecall 0.8)                  */
/* ------------------------------------------------------------------ */

describe("W6 boss contract (design-review)", () => {
  const level = loadLevel(W6, "boss.json");
  const spec = level.challenge.grader as GraderSpec;
  const config = level.lab.config as Record<string, unknown>;
  const faults = parseInspectionFaults(config);
  const allIds = faults.map((f) => f.id);

  it("the design document carries exactly the five graded faults", () => {
    expect(level.lab.labType).toBe("pipeline-debug");
    expect(allIds).toEqual([
      "fault-lora-math",
      "fault-int4-memory",
      "fault-flash-approximate",
      "fault-finetune-facts",
      "fault-delimiter-defence",
    ]);
    expect(flattenPipelineState(config).length).toBeGreaterThan(0);
  });

  it("the document's two costed figures are the planted arithmetic errors", () => {
    const state = config.pipelineState as Record<string, unknown>;
    // Claimed 524,288 adapter params at r=16 on 4096×4096; truth 131,072.
    expect(loraTrainableParams(4096, 4096, 16)).toBe(131072);
    expect(state.claimedAdapterParamsPerMatrix).toBe(524288);
    expect(state.claimedAdapterParamsPerMatrix).toBe(4 * loraTrainableParams(4096, 4096, 16));
    // Budgeted 140 GB for INT4 70B; truth 35 GB — 140 is the FP16 figure.
    expect(weightMemoryGB(70, 4)).toBe(35);
    expect(state.claimedInt4WeightMemoryGB).toBe(140);
    expect(state.claimedInt4WeightMemoryGB).toBe(weightMemoryGB(70, 16));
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
    expect(grade(spec, [...allIds, "fault-not-in-the-document"]).pass).toBe(false);
    expect(grade(spec, []).pass).toBe(false);
  });
});
