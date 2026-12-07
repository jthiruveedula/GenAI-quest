/**
 * Placement runner + page gate (M1-T10) — SSR smoke: the runner's
 * intro states the filing rule and the screen's limits; the page
 * keeps the door shut before Level 1 (M1-14) even when rendered
 * directly.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { loadPlacement } from "../../../src/content/loader";
import type { QuestStructure } from "../../../src/engine";
import {
  createFreshProgress,
  type ProgressV1,
} from "../../../src/storage/progress";
import {
  ProgressContext,
  type ProgressContextValue,
} from "../../../src/components/progress-context";
import { PlacementRunner } from "../../../src/features/placement/PlacementRunner";
import PlacementPage from "../../../src/routes/PlacementPage";

const ssr = (el: ReactElement): string =>
  renderToString(el).replace(/<!-- -->/g, "");

const structure: QuestStructure = [1, 2, 3, 4, 5, 6].map((n) => ({
  worldId: `world-0${n}`,
  levelIds: [`w${n}-l1`],
  bossLevelId: `w${n}-boss`,
}));

function contextValue(progress: ProgressV1): ProgressContextValue {
  return {
    progress,
    update: () => undefined,
    resolvedTheme: "light",
    reducedMotion: true,
    setTheme: () => undefined,
    setReducedMotion: () => undefined,
    setSound: () => undefined,
  };
}

const fresh = (): ProgressV1 =>
  createFreshProgress(new Date("2026-12-06T12:00:00.000Z"));

describe("PlacementRunner intro", () => {
  it("states the evidence rule, the screen's limits, and provisionality", () => {
    const html = ssr(
      createElement(
        ProgressContext.Provider,
        { value: contextValue(fresh()) },
        createElement(PlacementRunner, {
          index: loadPlacement(),
          structure,
          worlds: [],
          update: () => undefined,
          onRestart: () => undefined,
        }),
      ),
    );
    expect(html).toContain("Five Gatekeeper trials");
    expect(html).toContain("never move your placement on their own");
    expect(html).toContain("first filed answer per trial is the evidence");
    expect(html).toContain("provisional");
    expect(html).toContain("Begin the survey");
  });
});

describe("PlacementPage gate (M1-14)", () => {
  it("a fresh chart sees the locked door, not the survey", () => {
    const html = ssr(
      createElement(
        ProgressContext.Provider,
        { value: contextValue(fresh()) },
        createElement(PlacementPage),
      ),
    );
    expect(html).toContain("Challenge a Gatekeeper");
    // Content is still loading in SSR (async loader), so the page
    // shows its honest loading state rather than any survey UI.
    expect(html).not.toContain("Begin the survey");
    expect(html).not.toContain("File this answer");
  });
});
