/**
 * SSR smoke tests for the M1 lab components (repo convention: Vitest in
 * node env, no DOM library — interactive behaviour is covered by the
 * Playwright suite in M1-T11). These prove the components render their
 * accessible structure — instructions, tier status region, controls and
 * the data-table equivalents — without a browser.
 */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Lab } from "../../../src/content/types";
import SamplingLab from "../../../src/labs/sampling/SamplingLab";
import TokenizerLab from "../../../src/labs/tokenizer/TokenizerLab";

const tokenizerLab: Lab = {
  labType: "tokenizer",
  title: "The Sorting Machine",
  instructions: "Feed text to the machine and count the pieces.",
  config: {
    simulatedDataLabel: "Demo tokenizer (approximate teaching splitter — not BPE)",
    starterText: "Hello tokens",
    tasks: [{ id: "t1", prompt: "Predict the count.", text: "Hello tokens" }],
  },
  completableOffline: true,
};

const samplingLab: Lab = {
  labType: "sampling-visualizer",
  title: "The Roulette Wheel",
  instructions: "Shape the distribution, then draw.",
  config: {
    simulatedDataLabel: "Curated example logits — not a live model run",
    seed: "test-seed",
  },
  completableOffline: true,
};

describe("TokenizerLab (SSR smoke)", () => {
  it("renders title, instructions, tier status and the predict task", () => {
    const html = renderToString(createElement(TokenizerLab, { lab: tokenizerLab }));
    expect(html).toContain("The Sorting Machine");
    expect(html).toContain("Feed text to the machine");
    expect(html).toContain('role="status"');
    expect(html).toContain("Predict the count");
    expect(html).toContain("GPT-2 · BPE");
    expect(html).toContain("Reveal count");
  });
});

describe("SamplingLab (SSR smoke)", () => {
  it("renders sliders, the data table equivalent and the seeded draw control", () => {
    const html = renderToString(createElement(SamplingLab, { lab: samplingLab }));
    expect(html).toContain("The Roulette Wheel");
    expect(html).toContain('aria-label="Temperature"');
    expect(html).toContain('aria-label="Top-k"');
    expect(html).toContain('aria-label="Top-p"');
    expect(html).toContain("Distribution table (text version of the chart)");
    expect(html).toContain("Draw one token (seeded)");
    expect(html).toContain("cumulative-probability axis");
  });

  it("emits gradeable state synchronously on mount (server render runs effects? no — check via props capture in client tests)", () => {
    // Emission happens in effects (client). Here we only assert the
    // component accepts the framework props without throwing.
    const html = renderToString(
      createElement(SamplingLab, { lab: samplingLab, onStateChange: () => undefined }),
    );
    expect(html.length).toBeGreaterThan(100);
  });
});
