/**
 * Home hero: the block reserved for a returning learner's call to action
 * is not reserved once every territory is charted (there is none to come).
 */

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ProgressContext } from "../../../src/components/progress-context";
import { loadWorlds } from "../../../src/content/loader";
import MapHome from "../../../src/routes/MapHome";
import { createFreshProgress } from "../../../src/storage/progress";

const hero = (bossesPassed: string[]) => {
  const progress = { ...createFreshProgress(new Date("2026-12-07T00:00:00.000Z")), bossesPassed };
  const noop = () => {};
  return renderToString(
    createElement(
      ProgressContext.Provider,
      {
        value: {
          progress,
          update: noop,
          resolvedTheme: "light",
          reducedMotion: true,
          setTheme: noop,
          setReducedMotion: noop,
          setSound: noop,
        },
      },
      createElement(MemoryRouter, null, createElement(MapHome)),
    ),
  );
};

describe("home hero reserve", () => {
  it("holds the block while a call to action is still to come", () => {
    expect(hero(["world-01"])).toContain("data-returning");
  });

  it("reserves nothing on a fully charted save", () => {
    expect(hero(loadWorlds().map((w) => w.id))).not.toContain("data-returning");
  });
});
