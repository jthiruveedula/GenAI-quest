/**
 * Level 0 (M1-T10 / panel M1-5) — SSR smoke: the landing section
 * renders its chrome (title, discovery stamps, the road counter)
 * around the lazy machine; the machine itself loads as its own
 * chunk in the browser.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import {
  ProgressContext,
  type ProgressContextValue,
} from "../../../src/components/progress-context";
import { LevelZero } from "../../../src/features/level0/LevelZero";

const ssr = (el: ReactElement): string =>
  renderToString(el).replace(/<!-- -->/g, "");

const contextValue: ProgressContextValue = {
  progress: createFreshProgress(new Date("2026-12-06T12:00:00.000Z")),
  update: () => undefined,
  resolvedTheme: "light",
  reducedMotion: true,
  setTheme: () => undefined,
  setReducedMotion: () => undefined,
  setSound: () => undefined,
};

describe("LevelZero", () => {
  it("renders the playground chrome with all six discovery stamps", () => {
    const html = ssr(
      createElement(
        MemoryRouter,
        null,
        createElement(
          ProgressContext.Provider,
          { value: contextValue },
          createElement(LevelZero, {
            firstLevelPath: "/world/world-01/level/w1-l1",
          }),
        ),
      ),
    );
    expect(html).toContain("Break the tokenizer");
    expect(html).toContain("Level 0");
    expect(html).toContain("Discoveries: 0 of 6");
    for (const label of [
      "Emoji",
      "Non-Latin script",
      "Code",
      "Numbers",
      "ALL CAPS",
      "Repeated letters",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("Begin Waypoint 1");
  });
});
