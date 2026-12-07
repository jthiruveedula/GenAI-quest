/**
 * Load-error wiring pins (source) — code-review H-1 follow-up.
 *
 * The platform wave gave the map, world, and player pages an honest
 * failure surface for a rejected content load (ContentLoadError +
 * a retry that re-runs the load effect). Placement, Profile, and
 * Card were the remaining loader consumers still calling
 * `loadLevelsAsync()` with no `.catch` — a failed load there hung
 * the page on its loading line forever. There is no DOM test
 * environment in this repo, so — as with the lab-emission seam —
 * the wiring is pinned at the source level: each page must import
 * the shared surface, catch the load, and render the surface with
 * a retry that bumps the attempt counter the effect depends on.
 */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel: string) =>
  readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");

describe("page load-error wiring (source)", () => {
  it.each([
    ["src/routes/PlacementPage.tsx"],
    ["src/routes/ProfilePage.tsx"],
    ["src/routes/CardPage.tsx"],
  ])(
    "%s catches its content load and renders ContentLoadError with a retry",
    (rel) => {
      const src = read(rel);
      expect(src).toContain(
        'import { ContentLoadError } from "../components/ErrorBoundary";',
      );
      // The load itself is caught — no bare .then on loadLevelsAsync.
      expect(src).toContain(".catch(() => {");
      expect(src).toContain("setLoadError(true)");
      // The surface renders, and its retry clears the error and
      // re-runs the effect via the attempt counter in its deps.
      expect(src).toContain("<ContentLoadError");
      expect(src).toContain("setLoadError(false)");
      expect(src).toContain("setAttempt((a) => a + 1)");
      expect(src).toContain("}, [attempt]);");
    },
  );

  it("CardPage never blocks a shared snapshot behind its own load error", () => {
    const src = read("src/routes/CardPage.tsx");
    expect(src).toContain("loadError && !isShared");
  });
});
