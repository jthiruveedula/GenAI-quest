/**
 * Fix loop — Accessibility M-5 (lab parts): lab controls meet the app's
 * own target-size convention (min-h-11 / 44 px). Buttons, labelled
 * rows, inputs and summaries take the shared sizes from
 * src/labs/shared/controls.ts; range inputs take the `gq-lab-range`
 * class whose stylesheet (lab-controls.css) gives a 44 px hit area and
 * a 28 px thumb — the thumb pseudo-elements are CSS-only, so the
 * stylesheet itself is asserted here.
 *
 * SSR renders serialize inline styles, so the 44 px minimums are
 * asserted on real rendered output, not just on constants.
 */

import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Lab } from "../../../src/content/types";
import SamplingLab from "../../../src/labs/sampling/SamplingLab";
import TokenizerLab from "../../../src/labs/tokenizer/TokenizerLab";
import { PredictionGate } from "../../../src/labs/shared/LabShell";
import type { PredictionConfig } from "../../../src/labs/shared/prediction";
import { LAB_RANGE_CLASS, LAB_TARGET_PX } from "../../../src/labs/shared/controls";

const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");

const MIN_H = `min-height:${LAB_TARGET_PX}px`;
const occurrences = (html: string, needle: string) => html.split(needle).length - 1;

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

const mcPrediction: PredictionConfig = {
  id: "p1",
  prompt: "Which token comes next?",
  grader: {
    kind: "multiple-choice",
    options: [" the", " a"],
    correctIndex: 0,
    explanation: "The machine favours the likelier continuation.",
  } as PredictionConfig["grader"],
};

describe("lab buttons meet the 44 px convention (M-5)", () => {
  it("the convention constant is the app's min-h-11", () => {
    expect(LAB_TARGET_PX).toBe(44);
  });

  it("SamplingLab: Draw + Reset buttons render at min-height 44", () => {
    const html = ssr(createElement(SamplingLab, { lab: samplingLab }));
    expect(html).toContain("Draw one token (seeded)");
    expect(html).toContain("Reset draws");
    expect(occurrences(html, MIN_H)).toBeGreaterThanOrEqual(2);
  });

  it("TokenizerLab: Reveal buttons and kind rows render at min-height 44", () => {
    const html = ssr(createElement(TokenizerLab, { lab: tokenizerLab }));
    expect(html).toContain("Reveal count");
    // Reveal button + prediction input + 2 tokenizer-kind rows.
    expect(occurrences(html, MIN_H)).toBeGreaterThanOrEqual(4);
  });

  it("PredictionGate: option rows and the Commit button render at min-height 44", () => {
    const html = ssr(
      createElement(PredictionGate, { prediction: mcPrediction }, createElement("p", null, "lab")),
    );
    expect(html).toContain("Commit your call");
    // 2 option rows + the commit button.
    expect(occurrences(html, MIN_H)).toBeGreaterThanOrEqual(3);
  });
});

describe("lab range inputs (M-5)", () => {
  it("all three SamplingLab sliders carry the shared range class", () => {
    const html = ssr(createElement(SamplingLab, { lab: samplingLab }));
    expect(occurrences(html, `class="${LAB_RANGE_CLASS}"`)).toBe(3);
  });

  it("the range stylesheet gives a 44 px hit area and a ≥24 px thumb", () => {
    const css = readFileSync(
      new URL("../../../src/labs/shared/lab-controls.css", import.meta.url),
      "utf8",
    );
    const rangeBlock = css.slice(css.indexOf(".gq-lab-range {"));
    expect(rangeBlock).toContain("min-height: 44px");
    const webkitThumb = css.slice(css.indexOf("::-webkit-slider-thumb"));
    expect(webkitThumb).toContain("width: 28px");
    expect(webkitThumb).toContain("height: 28px");
    const mozThumb = css.slice(css.indexOf("::-moz-range-thumb"));
    expect(mozThumb).toContain("width: 24px");
    expect(mozThumb).toContain("height: 24px");
  });
});
