/**
 * PredictionGate — v1.0.1 defects 1 + 4.
 *
 * Defect 1: the reveal promises "the candidate readout appears
 * beside your committed call" — the gate must render the readout
 * (the lab config's candidate probabilities) once a call is on
 * record, and never before (it would give the prediction away).
 *
 * Defect 4: a charted level reopened with the prediction uncommitted
 * and the lab re-locked — a silent reset. With a saved record the
 * gate presents the completed state (call, verdict, readout,
 * machine unlocked) plus a deliberate re-predict affordance; a
 * charted level never re-locks the machine at all.
 *
 * Repo convention: SSR structure here; interaction is Playwright's.
 */

import { createElement, type ReactElement } from "react";
import { renderToReadableStream, renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { loadLevelsAsync, getLevel } from "../../../src/content/loader";
import { LazyLab } from "../../../src/labs/registry";
import { PredictionGate } from "../../../src/labs/shared/LabShell";
import { parsePrediction, type PredictionConfig } from "../../../src/labs/shared/prediction";

const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");
const machine = createElement("p", null, "the machine");

const dialPrediction: PredictionConfig = {
  id: "w1-l1-prediction",
  prompt: "Before you run the machine: after 'The cat', which candidate does the model rate MOST likely?",
  grader: {
    kind: "multiple-choice",
    options: [" sat", " is", " ran", " sleeps"],
    correctIndex: 0,
    explanation: "The lab's curated distribution gives ' sat' p = 0.42.",
  },
  reveal: "The Next-Token Dial's candidate readout appears beside your committed call.",
  readout: [
    { token: " sat", probability: 0.42 },
    { token: " is", probability: 0.18 },
    { token: " ran", probability: 0.11 },
    { token: " sleeps", probability: 0.09 },
    { token: " (other)", probability: 0.2 },
  ],
};

describe("parsePrediction — the readout comes from the lab config", () => {
  beforeAll(async () => {
    await loadLevelsAsync();
  });

  it("reads World 1 L1's real candidate vector as the readout", () => {
    const level = getLevel("w1-l1");
    expect(level).toBeDefined();
    const parsed = parsePrediction(level!.lab);
    expect(parsed).not.toBeNull();
    expect(parsed!.readout).toHaveLength(5);
    expect(parsed!.readout![0]).toEqual({ token: " sat", probability: 0.42 });
  });

  it("a lab config without a probability vector promises no readout", () => {
    const level = getLevel("w1-l2");
    const parsed = parsePrediction(level!.lab);
    expect(parsed).not.toBeNull();
    expect(parsed!.readout).toBeUndefined();
  });
});

describe("PredictionGate — completed state (defect 4) + readout (defect 1)", () => {
  it("restores the committed call, verdict and readout; the machine is unlocked", () => {
    const html = ssr(
      createElement(
        PredictionGate,
        { prediction: dialPrediction, saved: { answer: 0, passed: true } },
        machine,
      ),
    );
    expect(html).toContain("Your call landed.");
    expect(html).toContain("Your call:");
    // The readout the reveal promises — every candidate + probability.
    expect(html).toContain("Candidate readout");
    expect(html).toContain("42%");
    expect(html).toContain("18%");
    expect(html).toContain("the model’s top call");
    expect(html).toContain("your call");
    // Deliberate replay affordance, and the lab is NOT locked.
    expect(html).toContain("Commit a new call");
    expect(html).not.toContain("Lab locked until you commit");
  });

  it("a restored miss reads honestly and still unlocks", () => {
    const html = ssr(
      createElement(
        PredictionGate,
        { prediction: dialPrediction, saved: { answer: 2, passed: false } },
        machine,
      ),
    );
    expect(html).toContain("Not this time.");
    expect(html).toContain("Candidate readout");
    expect(html).not.toContain("Lab locked until you commit");
  });

  it("before any commit: the form shows, the machine is locked, NO readout leaks", () => {
    const html = ssr(createElement(PredictionGate, { prediction: dialPrediction }, machine));
    expect(html).toContain("Commit your call");
    expect(html).toContain("Lab locked until you commit your prediction");
    expect(html).not.toContain("Candidate readout");
    expect(html).not.toContain("42%");
  });

  it("a charted level never re-locks the machine, even with no call on record", () => {
    const html = ssr(
      createElement(PredictionGate, { prediction: dialPrediction, charted: true }, machine),
    );
    expect(html).toContain("Commit your call");
    expect(html).toContain("already charted");
    expect(html).not.toContain("Lab locked until you commit");
  });
});

describe("LazyLab — every lab restores its saved call", () => {
  beforeAll(async () => {
    await loadLevelsAsync();
  });

  it("restores through a lab that forwards no prediction props", async () => {
    const { lab } = getLevel("w2-l1")!;
    const stream = await renderToReadableStream(
      createElement(LazyLab, { lab, savedPrediction: { answer: 0, passed: false } }),
    );
    await stream.allReady;
    const html = (await new Response(stream).text()).replace(/<!-- -->/g, "");
    expect(html).toContain("Not this time.");
    expect(html).not.toContain("Lab locked until you commit");
  });
});
