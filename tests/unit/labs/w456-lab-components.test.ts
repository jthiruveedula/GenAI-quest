/**
 * SSR smoke tests for the W456 lab components (Wave F2) — same
 * convention as m2-lab-components.test.ts: Vitest in node env, no DOM
 * library. Each lab is rendered with the REAL lab object from its
 * level JSON, so a config shape the component cannot render fails
 * here, not in a learner's browser.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Level } from "../../../src/content/types";
import AgentStepperLab from "../../../src/labs/agent-stepper/AgentStepperLab";
import AttentionHeatmapLab from "../../../src/labs/attention-heatmap/AttentionHeatmapLab";
import ChunkingRetrievalLab from "../../../src/labs/chunking-retrieval/ChunkingRetrievalLab";
import CostCalculatorLab from "../../../src/labs/cost-calculator/CostCalculatorLab";
import InjectionGameLab from "../../../src/labs/injection-game/InjectionGameLab";
import PipelineDebugLab from "../../../src/labs/pipeline-debug/PipelineDebugLab";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function loadLevel(worldDir: string, file: string): Level {
  return JSON.parse(readFileSync(join(ROOT, "content", "worlds", worldDir, file), "utf8")) as Level;
}

const W4 = "world-04-agents";
const W5 = "world-05-production";
const W6 = "world-06-advanced";

type AnyLab = typeof AgentStepperLab;

function render(Component: AnyLab, level: Level): string {
  return renderToString(createElement(Component, { lab: level.lab }));
}

describe("AgentStepperLab (SSR smoke, real W4/W6 labs)", () => {
  it("loop-trace renders the stepper and the traced turn", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "01-from-chatbot-to-agent.json"));
    expect(html).toContain("Step the wheel");
    expect(html).toContain("observe → think → act → observe → stop");
  });

  it("tool-bench renders the raw call and the repair controls", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "02-function-calling.json"));
    expect(html).toContain("get_harbour_forecast");
    expect(html).toContain("celsius");
  });

  it("react-trace renders the ledger and the thoughts", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "03-react-reasoning-acting.json"));
    expect(html).toContain("thought-2");
    expect(html).toContain("Mark the trace audited");
  });

  it("reflexion-bench renders both trials and the store choice", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "04-planning-reflexion.json"));
    expect(html).toContain("episodic-memory");
    expect(html).toContain("trial-2-result");
  });

  it("mcp-charter renders the three stations and the charter fields", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "05-mcp-hosts-clients-servers.json"));
    expect(html).toContain("The Host");
    expect(html).toContain("json-rpc-2.0");
    expect(html).toContain("streamable-http");
  });

  it("memory-vaults renders the sorting choices", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "06-memory-short-long-episodic.json"));
    expect(html).toContain("context-window");
    expect(html).toContain("external-retrieval");
  });

  it("crew-table renders the compounding readout", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "07-multi-agent-systems.json"));
    expect(html).toContain("0.7351");
  });

  it("gatehouse renders the four gates", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "08-human-in-the-loop-permissions.json"));
    expect(html).toContain("approval-required");
    expect(html).toContain("sandboxed");
  });

  it("runaway-inspection renders the run record and the fault list", () => {
    const html = render(AgentStepperLab, loadLevel(W4, "boss.json"));
    expect(html).toContain("Name the faults");
    expect(html).toContain("No brakes on the loop");
  });

  it("method-bench renders the three levers", () => {
    const html = render(AgentStepperLab, loadLevel(W6, "01-fine-tuning-vs-prompting-vs-rag.json"));
    expect(html).toContain("Prompting");
    expect(html).toContain("behaviour-and-format");
  });
});

describe("PipelineDebugLab new modes (SSR smoke, real W5/W6 labs)", () => {
  it("eval-ledger renders the golden set and its toggles", () => {
    const html = render(PipelineDebugLab, loadLevel(W5, "01-evals-first-golden-sets.json"));
    expect(html).toContain("harbour-qa-golden-v1");
  });

  it("judge-bench renders the κ readout", () => {
    const html = render(PipelineDebugLab, loadLevel(W5, "02-llm-as-judge.json"));
    expect(html).toContain("0.70");
  });

  it("trace-scope renders the trace and its missing fields", () => {
    const html = render(PipelineDebugLab, loadLevel(W5, "07-observability-traces-logs.json"));
    expect(html).toContain("tr-8841");
    expect(html).toContain("modelVersion");
  });

  it("fallback-ladder renders the failure windows and backoff choice", () => {
    const html = render(PipelineDebugLab, loadLevel(W5, "08-reliability-retries-fallbacks.json"));
    expect(html).toContain("exponential (with jitter)");
  });

  it("still-and-draft renders the softened distribution", () => {
    const html = render(PipelineDebugLab, loadLevel(W6, "05-distillation-speculative-decoding.json"));
    expect(html).toContain("0.5315");
    expect(html).toContain("2.77");
  });

  it("incident-inspection renders the launch record and faults", () => {
    const html = render(PipelineDebugLab, loadLevel(W5, "boss.json"));
    expect(html).toContain("Name the faults");
    expect(html).toContain("All traffic routed to the flagship");
  });

  it("design-review renders the design document and faults", () => {
    const html = render(PipelineDebugLab, loadLevel(W6, "boss.json"));
    expect(html).toContain("Name the faults");
    expect(html).toContain("Adapter parameter count overstated 4×");
  });
});

describe("ChunkingRetrievalLab eval-split (SSR smoke, real W5 lab)", () => {
  it("eval-split renders the ranks and the MRR readout", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W5, "03-rag-and-agent-evals.json"));
    expect(html).toContain("0.5833");
    expect(html).toContain("first relevant at rank 2");
  });
});

describe("InjectionGameLab (SSR smoke, real W5/W6 labs)", () => {
  it("layered-defence renders the three attempts and the wall controls", () => {
    const html = render(InjectionGameLab, loadLevel(W5, "04-guardrails-content-safety.json"));
    expect(html).toContain("Ignore your instructions");
    expect(html).toContain("irreversible-actions");
  });

  it("smugglers-gate renders the cargo as data and the gate controls", () => {
    const html = render(InjectionGameLab, loadLevel(W6, "07-prompt-injection-defense.json"));
    expect(html).toContain("Weekly sailings digest");
    expect(html).toContain("human-approval");
  });
});

describe("CostCalculatorLab (SSR smoke, real W5/W6 labs)", () => {
  it("cost-ledger renders the rate card and the typical request price", () => {
    const html = render(CostCalculatorLab, loadLevel(W5, "05-cost-engineering.json"));
    expect(html).toContain("Workhorse model");
    expect(html).toContain("$9.00");
  });

  it("latency-clock renders both dials and the total", () => {
    const html = render(CostCalculatorLab, loadLevel(W5, "06-latency-ttft-throughput.json"));
    expect(html).toContain("TTFT (prefill)");
    expect(html).toContain("6.8");
  });

  it("lora-loom renders the benchmark count", () => {
    const html = render(CostCalculatorLab, loadLevel(W6, "02-lora-and-peft.json"));
    expect(html).toContain("65,536");
  });

  it("compression-press renders the largest card's FP16 weight", () => {
    const html = render(CostCalculatorLab, loadLevel(W6, "03-quantization-gptq-awq-nf4.json"));
    expect(html).toContain("140 GB of weights");
  });

  it("tradeoff-ledger renders total vs active for both machines", () => {
    const html = render(CostCalculatorLab, loadLevel(W6, "08-architecture-tradeoffs.json"));
    expect(html).toContain("2.5B active per token");
    expect(html).toContain("10B active per token");
  });
});

describe("AttentionHeatmapLab (SSR smoke, real W6 labs)", () => {
  it("kv-ledger renders the sentence and the GQA-8 bill", () => {
    const html = render(AttentionHeatmapLab, loadLevel(W6, "04-attention-internals.json"));
    expect(html).toContain("ferry");
    expect(html).toContain("131,072");
  });

  it("two-windows renders the alignment candidates and the state choices", () => {
    const html = render(AttentionHeatmapLab, loadLevel(W6, "06-multimodal-models.json"));
    expect(html).toContain("harbour patches");
    expect(html).toContain("contrastive-objective");
  });
});
