/**
 * Lab state contracts — the blocking T8 fix.
 *
 * Two World 1 state-predicate challenges could never pass because the
 * labs did not emit the state shapes their graders check:
 *  - W1-L3 checks positionAdded / sameTokenTwoPositions /
 *    orderSwapChangesMeaning (its lab config carries a `targetState`).
 *  - W1-L6 checks factual.temperature / creative.temperature /
 *    creative.topP (its lab config carries `stations`).
 *
 * These tests load the REAL level JSON from content/, drive each lab's
 * state to its intended completion through the same pure builders the
 * components emit through (positionDemo.ts / stations.ts), and grade
 * with the REAL grade() from src/graders against the level's actual
 * challenge spec. A wrong state must fail.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Level } from "../../../src/content/types";
import { grade } from "../../../src/graders/grade";
import type { GraderSpec } from "../../../src/graders/types";
import {
  buildSamplingState,
  initialStationParams,
  parseStations,
  stationStateFor,
} from "../../../src/labs/sampling/stations";
import { computeDistribution, type SamplingParams } from "../../../src/labs/sampling/samplingMath";
import { parsePositionDemoConfig, positionDemoState } from "../../../src/labs/tokenizer/positionDemo";
import SamplingLab from "../../../src/labs/sampling/SamplingLab";
import TokenizerLab from "../../../src/labs/tokenizer/TokenizerLab";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function loadLevel(file: string): Level {
  return JSON.parse(
    readFileSync(join(ROOT, "content", "worlds", "world-01-foundations", file), "utf8"),
  ) as Level;
}

/* ------------------------------------------------------------------ */
/* W1-L3 — embeddings & position (tokenizer lab, token-to-vector)      */
/* ------------------------------------------------------------------ */

describe("W1-L3 state contract (position bench)", () => {
  const level = loadLevel("03-embeddings-and-position.json");
  const spec = level.challenge.grader as GraderSpec;
  const demoConfig = parsePositionDemoConfig(level.lab.config as Record<string, unknown>);

  it("the lab config really carries the demo the grader expects", () => {
    expect(level.lab.labType).toBe("tokenizer");
    expect(demoConfig).not.toBeNull();
    expect(demoConfig?.sentences).toEqual(["dog bites man", "man bites dog"]);
    expect(demoConfig?.targetState).toEqual({
      positionAdded: true,
      sameTokenTwoPositions: "different-vectors",
      orderSwapChangesMeaning: true,
    });
  });

  it("passes when the learner switches positional information on", () => {
    const state = positionDemoState(demoConfig!.sentences, true);
    // The derived state must equal the config's declared target state.
    expect(state).toEqual(demoConfig?.targetState);
    const result = grade(spec, state);
    expect(result.feedback).toEqual([]);
    expect(result.pass).toBe(true);
    expect(result.score01).toBe(1);
  });

  it("fails when positional information is left off", () => {
    const state = positionDemoState(demoConfig!.sentences, false);
    expect(state).toEqual({
      positionAdded: false,
      sameTokenTwoPositions: "same-vector",
      orderSwapChangesMeaning: false,
    });
    const result = grade(spec, state);
    expect(result.pass).toBe(false);
    expect(result.score01).toBe(0);
  });

  it("fails on the old tokenizer emission, which had none of the checked paths", () => {
    const legacyState = {
      text: "dog bites man",
      tokenCount: 3,
      tokens: ["dog", " bites", " man"],
      predictions: {},
      counts: {},
    };
    expect(grade(spec, legacyState).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* W1-L6 — sampling (two stations)                                     */
/* ------------------------------------------------------------------ */

describe("W1-L6 state contract (two stations)", () => {
  const level = loadLevel("06-sampling-decoding.json");
  const spec = level.challenge.grader as GraderSpec;
  const stations = parseStations(level.lab);
  const candidates = [
    { token: " policy", logit: 2.2 },
    { token: " refund", logit: 1.4 },
    { token: " banana", logit: 0.1 },
  ];

  /** Assemble an emission exactly as SamplingLab's effect does. */
  function emit(paramsByStation: Record<string, SamplingParams>) {
    const stationStates: Record<string, ReturnType<typeof stationStateFor>> = {};
    for (const s of stations) stationStates[s.id] = stationStateFor(candidates, paramsByStation[s.id]);
    const active = paramsByStation[stations[0].id];
    return buildSamplingState({
      activeParams: active,
      activeDistribution: computeDistribution(candidates, active),
      drawTokens: [],
      histogram: {},
      stations,
      stationStates,
    });
  }

  it("the lab config really carries the two stations", () => {
    expect(level.lab.labType).toBe("sampling-visualizer");
    expect(stations.map((s) => s.id)).toEqual(["factual", "creative"]);
  });

  it("passes when both stations are set for their jobs", () => {
    const state = emit({
      factual: { temperature: 0.2, topK: 0, topP: 0.9 },
      creative: { temperature: 1.0, topK: 0, topP: 0.95 },
    });
    expect(state.factual).toMatchObject({ temperature: 0.2 });
    expect(state.creative).toMatchObject({ temperature: 1.0, topP: 0.95 });
    const result = grade(spec, state);
    expect(result.feedback).toEqual([]);
    expect(result.pass).toBe(true);
  });

  it("fails at the untouched defaults (no station work done)", () => {
    const state = emit(initialStationParams(stations));
    const result = grade(spec, state);
    expect(result.pass).toBe(false);
    // Only the factual-temperature check fails at defaults: creative
    // defaults (T=1, top-p=1) are already inside their bands.
    const failed = result.checks.filter((c) => !c.pass);
    expect(failed).toHaveLength(1);
    expect(failed[0].message).toContain("conservative temperature");
  });

  it("fails when the stations are set the wrong way round", () => {
    const state = emit({
      factual: { temperature: 1.2, topK: 0, topP: 1 },
      creative: { temperature: 0.2, topK: 0, topP: 0.5 },
    });
    const result = grade(spec, state);
    expect(result.pass).toBe(false);
    expect(result.checks.every((c) => !c.pass)).toBe(true);
  });

  it("fails on the old flat emission, which had no station paths", () => {
    const legacyState = { temperature: 0.2, topK: 0, topP: 0.95, keptTokens: [], draws: [], histogram: {} };
    expect(grade(spec, legacyState).pass).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* The components themselves consume the configs (SSR structure)       */
/* ------------------------------------------------------------------ */

describe("components render the configured benches", () => {
  it("TokenizerLab renders the position bench for the real L3 lab", () => {
    const level = loadLevel("03-embeddings-and-position.json");
    const html = renderToString(createElement(TokenizerLab, { lab: level.lab }));
    expect(html).toContain("Position bench");
    expect(html).toContain("Positional information");
    expect(html).toContain("dog bites man");
    expect(html).toContain("man bites dog");
  });

  it("SamplingLab renders both stations for the real L6 lab", () => {
    const level = loadLevel("06-sampling-decoding.json");
    const html = renderToString(createElement(SamplingLab, { lab: level.lab }));
    expect(html).toContain("Station A — factual support answer");
    expect(html).toContain("Station B — coffee-shop name brainstorm");
    expect(html).toContain("On the bench now");
  });
});
