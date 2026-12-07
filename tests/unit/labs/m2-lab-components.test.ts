/**
 * SSR smoke tests for the M2 lab components (Wave B) — same convention
 * as lab-components.test.ts: Vitest in node env, no DOM library. Each
 * lab is rendered with the REAL lab object from its level JSON, so a
 * config shape the component cannot render fails here, not in a
 * learner's browser.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Level } from "../../../src/content/types";
import ChunkingRetrievalLab from "../../../src/labs/chunking-retrieval/ChunkingRetrievalLab";
import EmbeddingMapLab from "../../../src/labs/embedding-map/EmbeddingMapLab";
import PipelineDebugLab from "../../../src/labs/pipeline-debug/PipelineDebugLab";
import PromptBuilderLab from "../../../src/labs/prompt-builder/PromptBuilderLab";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function loadLevel(worldDir: string, file: string): Level {
  return JSON.parse(readFileSync(join(ROOT, "content", "worlds", worldDir, file), "utf8")) as Level;
}

const W2 = "world-02-prompting";
const W3 = "world-03-rag";

function render(Component: typeof PromptBuilderLab, level: Level): string {
  return renderToString(createElement(Component, { lab: level.lab }));
}

describe("PromptBuilderLab (SSR smoke, real W2 labs)", () => {
  it("role-bench renders the scroll and the four benches", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "01-anatomy-of-a-prompt.json"));
    expect(html).toContain("You are TerraceDesk");
    expect(html).toContain('role="status"');
  });

  it("exemplar-bench renders the tickets and both run controls", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "02-few-shot-in-context-learning.json"));
    expect(html).toContain("Run zero-shot (empty rail)");
    expect(html).toContain("Run few-shot (rail pinned)");
  });

  it("spec-bench renders the article and the spec elements", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "03-instruction-design.json"));
    expect(html).toContain("Terrace Weather Bulletin");
  });

  it("reasoning-bench renders the problem and the audit table", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "04-chain-of-thought.json"));
    expect(html).toContain("7 crates with 24 scrolls");
  });

  it("vote-bench renders the five paths and the tally control", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "05-self-consistency-decomposition-trees.json"));
    expect(html).toContain("Sample the 5 paths");
  });

  it("schema-bench renders the email and the raw output", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "06-structured-output.json"));
    expect(html).toContain("A-1042");
    expect(html).toContain("Run the validator");
  });

  it("chain-bench renders the four steps and the token ledger", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "07-prompt-chaining-and-dspy.json"));
    expect(html).toContain("mega-prompt");
  });

  it("experiment-bench renders the scoreboard", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "08-evaluating-prompts.json"));
    expect(html).toContain("Prompt A");
    expect(html).toContain("Prompt B");
  });

  it("extractor-inspection renders the artefact and the fault list", () => {
    const html = render(PromptBuilderLab, loadLevel(W2, "boss.json"));
    expect(html).toContain("Fault report");
    expect(html).toContain("Invoice Sample");
  });
});

describe("EmbeddingMapLab (SSR smoke, real W3 labs)", () => {
  it("word-pins renders the pins and the computed readout table", () => {
    const html = render(EmbeddingMapLab, loadLevel(W3, "01-what-an-embedding-is.json"));
    expect(html).toContain("harbour");
    expect(html).toContain("Pin readouts (text version of the chart)");
    expect(html).toContain("0.96");
  });

  it("siamese-pairs renders the trainer and the ledger", () => {
    const html = render(EmbeddingMapLab, loadLevel(W3, "03-sentence-embeddings-sbert.json"));
    expect(html).toContain("Run a training step");
    expect(html).toContain("49,995,000");
  });
});

describe("ChunkingRetrievalLab (SSR smoke, real W3 labs)", () => {
  it("finder-comparison renders both benches and the four questions", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W3, "02-semantic-vs-keyword-search.json"));
    expect(html).toContain("Reveal the finders");
    expect(html).toContain("Gull Island");
  });

  it("chunking-strategies renders the strategies and the overlap pricer", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W3, "04-chunking.json"));
    expect(html).toContain("Price the overlap patch");
    expect(html).toContain("1400");
  });

  it("ann-recall renders the exact shelf and the effort dial", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W3, "05-indexing-and-ann-search.json"));
    expect(html).toContain("recall@5");
    expect(html).toContain("Crane effort");
  });

  it("rag-pipeline renders the five stations", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W3, "06-rag-pipeline-end-to-end.json"));
    expect(html).toContain("embed the question");
    expect(html).toContain("Run the whole pipeline");
  });

  it("rerank-and-rewrite renders the catch and the Lens control", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W3, "07-reranking-hyde-query-rewriting.json"));
    expect(html).toContain("Run the Lens (rerank)");
    expect(html).toContain("precision@5 before");
  });

  it("entailment-check renders the spans, the claims and the audit control", () => {
    const html = render(ChunkingRetrievalLab, loadLevel(W3, "08-grounding-citations-faithfulness.json"));
    expect(html).toContain("Check the audit");
    expect(html).toContain("18:30");
  });
});

describe("PipelineDebugLab (SSR smoke, real W3 boss)", () => {
  it("renders the plant's gauges and the fault list", () => {
    const html = render(PipelineDebugLab, loadLevel(W3, "boss.json"));
    expect(html).toContain("Name the faults");
    expect(html).toContain("32000");
    expect(html).toContain('role="status"');
  });
});
