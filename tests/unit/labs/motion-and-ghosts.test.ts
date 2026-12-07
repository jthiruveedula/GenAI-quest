/**
 * R2 labs fix wave — the motion vocabulary, sampling ghosts (M1-18), and
 * the generalised Predict-Then-Play gate (M1-4).
 *
 * The vocabulary tests pin the panel's exact values (Creative Panel R2,
 * Sound & Motion Craft Finding 1): if anyone re-introduces a slot-machine
 * curve or a layout-property duration, these fail before a human has to
 * notice. Ghost tests pin the view-layer contract: cap 20, newest at 30%
 * opacity, ≥10 visible ticks after 10 draws on one token.
 */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Lab } from "../../../src/content/types";
import {
  HAND,
  HONEST_DRAW,
  PRESS_SPRING,
  SETTLE,
  TRACE,
  pressSpringForWorld,
} from "../../../src/labs/motion";
import SamplingLab from "../../../src/labs/sampling/SamplingLab";
import {
  GHOST_CAP,
  GHOST_OPACITY,
  ghostTicksFor,
} from "../../../src/labs/sampling/ghosts";
import type { DrawResult } from "../../../src/labs/sampling/samplingMath";
import { parsePrediction } from "../../../src/labs/shared/prediction";

describe("lab motion vocabulary (panel R2, Finding 1)", () => {
  it("Settle is --ease-ink at 200/320 ms", () => {
    expect(SETTLE.easing).toBe("cubic-bezier(0.22, 0.8, 0.24, 1)");
    expect(SETTLE.durationMs).toBe(200);
    expect(SETTLE.drawDurationMs).toBe(320);
    expect(SETTLE.transition).toContain("transform");
  });

  it("Trace is --ease-route at 320/560 ms", () => {
    expect(TRACE.easing).toBe("cubic-bezier(0.45, 0, 0.15, 1)");
    expect(TRACE.durationMs).toBe(320);
    expect(TRACE.sceneDurationMs).toBe(560);
  });

  it("The Honest Draw is linear at exactly 180 ms — no ease, ever", () => {
    expect(HONEST_DRAW.easing).toBe("linear");
    expect(HONEST_DRAW.durationMs).toBe(180);
  });

  it("no pattern in the vocabulary uses the banned slot-machine curve", () => {
    for (const p of [SETTLE, TRACE, HONEST_DRAW]) {
      expect(p.easing).not.toContain("ease-out");
    }
  });

  it("The Press is the one true spring, with the per-world damping ladder", () => {
    expect(PRESS_SPRING.stiffness).toBe(380);
    expect(PRESS_SPRING.mass).toBe(0.9);
    expect(PRESS_SPRING.damping).toBe(26);
    expect(pressSpringForWorld(1).damping).toBe(22);
    expect(pressSpringForWorld(2).damping).toBe(24);
    expect(pressSpringForWorld(5).damping).toBe(30);
    // W6 = critical damping at 380/0.9: the seal arrives and stops dead.
    expect(pressSpringForWorld(6).damping).toBe(37);
    expect(pressSpringForWorld(99).damping).toBe(26);
  });

  it("The Hand has no easing and no duration — the finger is the curve", () => {
    expect(HAND.durationMs).toBe(0);
  });
});

function draw(index: number, token = `t${index}`): DrawResult {
  return { token, probability: 0.25, uniform: 0.5, index };
}

describe("sampling ghosts (M1-18 completion)", () => {
  it("no draws → no ghosts", () => {
    expect(ghostTicksFor([], 0)).toEqual([]);
  });

  it("ghosts land only on their own token's bar, in draw order", () => {
    const draws = [draw(1), draw(0), draw(1), draw(1)];
    const ticks = ghostTicksFor(draws, 1);
    expect(ticks.map((t) => t.key)).toEqual([0, 2, 3]);
    expect(ticks.map((t) => t.slot)).toEqual([0, 1, 2]);
    expect(ghostTicksFor(draws, 0)).toHaveLength(1);
    expect(ghostTicksFor(draws, 2)).toEqual([]);
  });

  it("the newest ghost sits at full ghost strength (30% opacity)", () => {
    const ticks = ghostTicksFor([draw(0), draw(0), draw(0)], 0);
    expect(ticks[ticks.length - 1].opacity).toBeCloseTo(GHOST_OPACITY, 10);
    expect(ticks[0].opacity).toBeLessThan(ticks[ticks.length - 1].opacity);
    expect(GHOST_OPACITY).toBe(0.3);
  });

  it("caps at 20 ghosts — the oldest fall out of the window", () => {
    const draws = Array.from({ length: 25 }, () => draw(0));
    const ticks = ghostTicksFor(draws, 0);
    expect(GHOST_CAP).toBe(20);
    expect(ticks).toHaveLength(20);
    expect(ticks[0].key).toBe(5);
    expect(ticks[ticks.length - 1].opacity).toBeCloseTo(GHOST_OPACITY, 10);
  });

  it("after 10 draws on one token, 10 ticks are visible (acceptance criterion)", () => {
    const draws = Array.from({ length: 10 }, () => draw(2));
    expect(ghostTicksFor(draws, 2)).toHaveLength(10);
  });
});

function labWith(config: Record<string, unknown>): Lab {
  return {
    labType: "sampling-visualizer",
    title: "The Roulette Wheel",
    instructions: "Shape the distribution, then draw.",
    config: { simulatedDataLabel: "Curated example logits", ...config },
    completableOffline: true,
  };
}

describe("Predict-Then-Play gate parsing (M1-4)", () => {
  it("accepts a multiple-choice prediction", () => {
    const p = parsePrediction(
      labWith({
        prediction: {
          id: "p1",
          prompt: "Which token wins?",
          grader: { kind: "multiple-choice", options: [" a", " b"], correctIndex: 0 },
        },
      }),
    );
    expect(p?.id).toBe("p1");
  });

  it("accepts a numeric prediction", () => {
    const p = parsePrediction(
      labWith({
        prediction: {
          id: "p2",
          prompt: "How many tokens?",
          grader: { kind: "numeric", target: 7, tolerancePct: 10 },
        },
      }),
    );
    expect(p?.id).toBe("p2");
  });

  it("no prediction in config → no gate", () => {
    expect(parsePrediction(labWith({}))).toBeNull();
  });

  it("unsupported grader kinds and malformed shapes → no gate (lab renders as before)", () => {
    expect(
      parsePrediction(
        labWith({
          prediction: { id: "p3", prompt: "?", grader: { kind: "set-match", expected: [] } },
        }),
      ),
    ).toBeNull();
    expect(parsePrediction(labWith({ prediction: { prompt: "no id" } }))).toBeNull();
    expect(
      parsePrediction(
        labWith({
          prediction: {
            id: "p4",
            prompt: "?",
            grader: { kind: "multiple-choice", options: "not-an-array" },
          },
        }),
      ),
    ).toBeNull();
  });
});

describe("Predict-Then-Play gate rendering (SSR smoke)", () => {
  it("a lab with a prediction renders the gate and locks the machine", () => {
    const html = renderToString(
      createElement(SamplingLab, {
        lab: labWith({
          prediction: {
            id: "p1",
            prompt: "Before you draw: which token is most likely?",
            grader: { kind: "multiple-choice", options: [" river", " bank"], correctIndex: 0 },
            reveal: "The wheel agrees.",
          },
        }),
      }),
    );
    expect(html).toContain("Predict, then play");
    expect(html).toContain("Before you draw: which token is most likely?");
    expect(html).toContain("Commit your call");
    // The lab is present but inert behind the gate's disabled fieldset.
    expect(html).toContain("Draw one token (seeded)");
    expect(html).toContain("disabled");
  });

  it("a lab without a prediction renders ungated, exactly as before", () => {
    const html = renderToString(createElement(SamplingLab, { lab: labWith({}) }));
    expect(html).not.toContain("Predict, then play");
    expect(html).toContain("Draw one token (seeded)");
  });
});
