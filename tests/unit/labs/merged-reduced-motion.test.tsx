/**
 * Fix loop — Accessibility M-1: labs must honour the shell's MERGED
 * reduced-motion value (in-app Profile setting + OS), not the OS media
 * query alone. The sampling lab's Honest Draw sweep is a WAAPI
 * animation, which the CSS kill-switch cannot stop — the merged value
 * has to reach the component and gate `animate()` in code.
 *
 * Proof strategy (repo convention: node-env Vitest, SSR + source pins;
 * live interaction is the Playwright suite's job):
 * - the pure merge rule is unit-tested directly;
 * - an SSR render of SamplingLab inside the REAL ProgressContext with
 *   the in-app setting ON (and no OS preference — node has no
 *   matchMedia, so the OS hook reads false) must render the bars with
 *   `transition:none`. Under the old OS-only hook this render carried
 *   the Settle transition — so this test fails on the pre-fix code;
 * - source pins lock the wiring: SamplingLab consumes the merged hook
 *   and the sweep stays behind its `!reducedMotion` guard.
 */

import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ProgressContext,
  type ProgressContextValue,
} from "../../../src/components/progress-context";
import type { Lab } from "../../../src/content/types";
import SamplingLab from "../../../src/labs/sampling/SamplingLab";
import { SETTLE } from "../../../src/labs/motion";
import { resolveMergedReducedMotion } from "../../../src/labs/shared/useMergedReducedMotion";
import { createFreshProgress } from "../../../src/storage/progress";

const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");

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

function contextValue(reducedMotion: boolean): ProgressContextValue {
  return {
    progress: createFreshProgress(new Date("2026-12-06T12:00:00.000Z")),
    update: () => undefined,
    resolvedTheme: "light",
    reducedMotion,
    setTheme: () => undefined,
    setReducedMotion: () => undefined,
    setSound: () => undefined,
  };
}

const samplingSource = readFileSync(
  new URL("../../../src/labs/sampling/SamplingLab.tsx", import.meta.url),
  "utf8",
);

describe("resolveMergedReducedMotion (the merge rule)", () => {
  it("the shell value is authoritative when a provider is present", () => {
    expect(resolveMergedReducedMotion(true, false)).toBe(true);
    expect(resolveMergedReducedMotion(false, true)).toBe(false);
    expect(resolveMergedReducedMotion(true, true)).toBe(true);
    expect(resolveMergedReducedMotion(false, false)).toBe(false);
  });

  it("falls back to the OS signal when no provider is above the lab", () => {
    expect(resolveMergedReducedMotion(null, true)).toBe(true);
    expect(resolveMergedReducedMotion(null, false)).toBe(false);
  });
});

describe("SamplingLab honours the in-app Reduced setting (M-1)", () => {
  it("in-app Reduced ON (OS silent) renders the bars with no transition", () => {
    const html = ssr(
      createElement(
        ProgressContext.Provider,
        { value: contextValue(true) },
        createElement(SamplingLab, { lab: samplingLab }),
      ),
    );
    // Bars morph via `transition: reducedMotion ? "none" : SETTLE.transition`.
    expect(html).toContain("transition:none");
    expect(html).not.toContain(SETTLE.transition);
  });

  it("in-app Reduced OFF renders the Settle morph", () => {
    const html = ssr(
      createElement(
        ProgressContext.Provider,
        { value: contextValue(false) },
        createElement(SamplingLab, { lab: samplingLab }),
      ),
    );
    expect(html).toContain(SETTLE.transition);
  });

  it("outside the shell (no provider) the OS baseline still applies", () => {
    // Node env: no matchMedia → OS hook reads false → full motion.
    const html = ssr(createElement(SamplingLab, { lab: samplingLab }));
    expect(html).toContain(SETTLE.transition);
  });
});

describe("SamplingLab sweep wiring (source pins)", () => {
  it("consumes the merged hook, not the OS-only hook", () => {
    expect(samplingSource).toContain("useMergedReducedMotion()");
    expect(samplingSource).not.toContain("usePrefersReducedMotion()");
  });

  it("the WAAPI sweep stays behind the merged !reducedMotion guard", () => {
    expect(samplingSource).toContain("if (!reducedMotion && markerRef.current");
    expect(samplingSource).toContain("markerRef.current.animate(");
  });
});
