/**
 * Contrast-as-code suite — panel M1-3.
 * Runs the same enumeration as scripts/check-contrast.mjs over the real
 * design tokens so `npm test` alone fails if a token edit breaks a
 * WCAG pair. The CLI additionally writes scripts/out/contrast-matrix.md.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM contrast core shared with the CLI; no TS types ship with it.
import { buildMatrixMarkdown, contrastRatio, enumeratePairs, parseTokens } from "../../../scripts/lib/contrast-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

interface Pair {
  theme: string;
  fg: string;
  fgValue: string;
  bg: string;
  bgValue: string;
  ratio: number;
  min: number;
  kind: "text" | "large-ui" | "exempt";
}

const pairs: Pair[] = enumeratePairs(
  parseTokens(readFileSync(join(ROOT, "src", "styles", "tokens.css"), "utf8")),
);

describe("contrastRatio (WCAG 2.1 relative luminance)", () => {
  it("black on white is 21:1 and order-free", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 1);
  });

  it("reproduces the design-system §4.3 verified values", () => {
    expect(contrastRatio("#191a24", "#fbfaf6")).toBeCloseTo(16.55, 1);
    expect(contrastRatio("#191a24", "#ffc94d")).toBeCloseTo(11.29, 1);
    expect(contrastRatio("#ffffff", "#0a6653")).toBeCloseTo(6.91, 1);
  });
});

describe("token pair matrix (M1-3)", () => {
  it("enumerates the full permitted matrix (both themes + world fills + night-chart scene + figure plates)", () => {
    expect(pairs.length).toBeGreaterThanOrEqual(60);
    expect(new Set(pairs.map((p) => p.theme))).toEqual(new Set(["light", "dark", "fills", "scene", "figure plate"]));
    /* The scene is the game-first art direction: its ink, muted, lamp and
     * state colours must be enumerated against both scene surfaces. */
    expect(pairs.filter((p) => p.theme === "scene").length).toBeGreaterThanOrEqual(16);
  });

  it("every non-exempt pair meets its WCAG minimum", () => {
    const failures = pairs.filter((p) => p.kind !== "exempt" && p.ratio < p.min);
    expect(failures).toEqual([]);
  });

  it("the generated matrix renders a row per pair", () => {
    const md = buildMatrixMarkdown(pairs) as string;
    expect(md).toContain("GENERATED");
    expect(md.split("\n").filter((l) => l.startsWith("| ")).length).toBe(pairs.length + 1);
  });
});
