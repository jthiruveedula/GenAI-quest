/**
 * Figure registry SSR tests (player side) — repo convention: Vitest in
 * node env, no DOM library. Every registered figure renders on the night
 * scene plate: the visible title, exactly one accessible image named by
 * the block alt text, an aria-hidden drawing and the visible caption. An
 * unregistered figureId keeps the dashed instrument frame with the alt
 * text as the visible reading. The registry lookup ignores inherited
 * object keys, ConceptBlocks and the game-first level page route figure
 * blocks to the plate, and the plate stylesheet keeps Still Ink (reduced
 * motion shows the final frame) and ruling M1-18 (no spin).
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FigurePlate } from "../../../src/components/figures/FigurePlate";
import { REGISTERED_FIGURE_IDS, getFigure } from "../../../src/components/figures/registry";
import { ConceptBlocks } from "../../../src/components/player/ConceptBlocks";

/** SSR html with React's text-boundary comment nodes stripped, so
 * assertions match the text a learner reads, not the wire format. */
const ssr = (el: ReactElement): string => renderToString(el).replace(/<!-- -->/g, "");

const figureBlock = (figureId: string) => ({
  kind: "figure" as const,
  figureId,
  alt: `alt text for ${figureId}`,
  caption: `caption for ${figureId}`,
});

describe("FigurePlate: registered figures", () => {
  it.each([...REGISTERED_FIGURE_IDS])("%s renders on the night plate as one accessible image", (id) => {
    const html = ssr(createElement(FigurePlate, { block: figureBlock(id) }));
    /* The night-plate hook: [data-scene] is what tokens.css re-lights. */
    expect(html).toMatch(/<figure data-scene="true" class="gq-figure /);
    expect(html).toContain(`<p class="sr-only">`);
    expect(html).toContain(`data-figure="${id}"`);
    expect(html).toContain(`Figure · ${getFigure(id)?.title}`);
    expect(html.match(/role="img"/g)).toHaveLength(1);
    expect(html).toContain(`aria-label="alt text for ${id}"`);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<svg[^>]*class="gq-figure-art"/);
    expect(html).toContain(`caption for ${id}</figcaption>`);
    expect(html).not.toContain("border-dashed");
  });
});

describe("FigurePlate: unregistered figureId", () => {
  it("keeps the dashed frame with the alt text as the visible reading", () => {
    const html = ssr(createElement(FigurePlate, { block: figureBlock("unregistered-figure") }));
    expect(html).toContain("border-dashed");
    expect(html).toContain("Figure · unregistered-figure");
    expect(html).toContain(">alt text for unregistered-figure</p>");
    expect(html).toContain("caption for unregistered-figure</figcaption>");
    expect(html).not.toContain("data-scene");
    expect(html).not.toContain('role="img"');
  });
});

describe("FigurePlate: screen-reader reading", () => {
  it.each([
    ["next-token-dial", "mat 46%, floor 22%, sofa 14%, other 18%"],
    ["switchboard", "The 0.07, cat 0.62, slept 0.14, because 0.12"],
    ["roulette-wheel", "53%, 30%, 13%, 3%, and top-p 0.8 keeps 2"],
  ])("%s reads out the values it draws", (id, values) => {
    expect(ssr(createElement(FigurePlate, { block: figureBlock(id) }))).toContain(values);
  });
});

describe("getFigure", () => {
  it.each(["__proto__", "toString", "constructor", "hasOwnProperty", "nope"])(
    "returns undefined for the unregistered key %s",
    (id) => {
      expect(getFigure(id)).toBeUndefined();
    },
  );

  it("returns the registration for a registered figureId", () => {
    expect(getFigure("switchboard")?.title).toBe("The Switchboard");
  });
});

describe("ConceptBlocks: figure blocks", () => {
  it("routes a figure block to the plate", () => {
    const html = ssr(createElement(ConceptBlocks, { blocks: [figureBlock("switchboard")] }));
    expect(html).toContain('data-figure="switchboard"');
    expect(html).toContain("Figure · The Switchboard");
    expect(html).toContain('aria-label="alt text for switchboard"');
  });
});

describe("figures.css plate contract", () => {
  const css = readFileSync(new URL("../../../src/components/figures/figures.css", import.meta.url), "utf8");

  it("the plate accent outranks the [data-scene] lamp accent", () => {
    expect(css).toMatch(/\.gq-figure\[data-scene\] \{\s*--accent: var\(--fig-accent\);/);
  });

  it("Still Ink: reduced motion, by media query or data-motion, stops every figure animation", () => {
    const media = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(media).toMatch(/^@media \(prefers-reduced-motion: reduce\) \{\s*\.gq-figure,\s*\.gq-figure \* \{\s*animation: none !important;/);
    expect(css).toMatch(/\[data-motion="reduced"\] \.gq-figure,\s*\[data-motion="reduced"\] \.gq-figure \* \{\s*animation: none !important;/);
  });

  it("M1-18: no keyframe rotates (no spin, swing or needle)", () => {
    expect(css).toContain("@keyframes");
    expect(css).not.toMatch(/rotate/);
  });
});

describe("game-first level page", () => {
  it("renders a plate for every figure block of the level concept", () => {
    const src = readFileSync(new URL("../../../src/pages/GameFirstLevelPage.tsx", import.meta.url), "utf8");
    expect(src).toContain('b.kind === "figure"');
    expect(src).toMatch(/figureBlocks\.map\(\(block, i\) => \(\s*<FigurePlate [^>]*block=\{block\} \/>/);
  });
});
