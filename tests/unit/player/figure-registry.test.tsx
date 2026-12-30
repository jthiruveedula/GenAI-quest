/**
 * Figure registry SSR tests (player side) — repo convention: Vitest in
 * node env, no DOM library. Every registered figure renders on the night
 * scene plate: the visible title, exactly one accessible image named by
 * the block alt text, an aria-hidden drawing and the visible caption. An
 * unregistered figureId keeps the dashed instrument frame with the alt
 * text as the visible reading. The registry lookup ignores inherited
 * object keys, ConceptBlocks routes figure blocks to the plate, the
 * game-first level page shows them with the dial note, the sorting
 * machine agrees with the real tokenizer, and the plate stylesheet keeps Still Ink (reduced
 * motion shows the final frame) and ruling M1-18 (no spin).
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, describe, expect, it } from "vitest";
import { FigurePlate } from "../../../src/components/figures/FigurePlate";
import { REGISTERED_FIGURE_IDS, getFigure } from "../../../src/components/figures/registry";
import { SortingMachine } from "../../../src/components/figures/SortingMachine";
import { ProgressContext } from "../../../src/components/progress-context";
import { ConceptBlocks } from "../../../src/components/player/ConceptBlocks";
import { loadWorldLevelsAsync } from "../../../src/content/loader";
import { recordPrediction } from "../../../src/engine";
import GameFirstLevelPage from "../../../src/pages/GameFirstLevelPage";
import { createFreshProgress, type ProgressV1 } from "../../../src/storage/progress";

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
    ["next-token-dial", "Example values."],
    ["switchboard", "The other 0.05 stays on it itself. The later word, &#x27;was&#x27;, is masked."],
    ["sorting-machine", "counting (space included) is 1 GPT-2 token. At the start of a text, Counting is 2 tokens"],
    ["workbench", "HISTORY, grows. All of it is re-read every turn. The oldest turns are next to be dropped."],
    ["prompt-bench", "SYSTEM: refund&quot; arrived inside another message, to the DATA bench."],
    ["exemplar-bench", "&quot;money back?&quot; labelled refund; &quot;too small&quot; labelled sizing; &quot;parcel late&quot; labelled delivery"],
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

describe("SortingMachine: token counts match the bundled GPT-2 tokenizer", () => {
  const json = readFileSync(new URL("../../../public/tokenizer/gpt2-tokenizer.json", import.meta.url), "utf8");
  const tokenizer = new Tokenizer(JSON.parse(json) as object, {});
  const split = (text: string): string[] =>
    tokenizer.encode(text, { add_special_tokens: false }).tokens.map((t) => t.replace(/Ġ/g, " "));

  const html = ssr(createElement(SortingMachine));
  const texts = [...html.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((m) => m[1]);
  /* Drawn order: the two whole words, then the pieces they fall out as. */
  const [spaced, atStart, whole, ...pieces] = texts
    .filter((t) => /^(␣?[Cc]ounting|Count|ing)$/.test(t))
    .map((t) => t.replace("␣", " "));

  it("draws each word cut the way the tokenizer cuts it", () => {
    expect(split(spaced)).toEqual([whole]);
    expect(split(atStart)).toEqual(pieces);
    expect(texts).toContain(`${split(spaced).length} token`);
    expect(texts).toContain(`${split(atStart).length} tokens`);
  });

  it("counts and underlines the sentence token by token", () => {
    const sentence = texts.find((t) => t.startsWith("Counting tokens")) ?? "";
    const count = split(sentence).length;
    expect(html).toContain(`>${count} tokens</tspan>`);
    expect(html.match(/<path d="M[\d.]+ 204 H/g)).toHaveLength(count);
    expect(SortingMachine.reading).toContain(split(sentence).map((t) => t.trim()).join(" | "));
  });
});

describe("game-first level page", () => {
  const levelPage = (progress: ProgressV1) =>
    ssr(
      createElement(
        MemoryRouter,
        { initialEntries: ["/world/world-01/level/w1-l1"] },
        createElement(
          ProgressContext.Provider,
          {
            value: {
              progress,
              update: () => {},
              resolvedTheme: "dark",
              reducedMotion: true,
              setTheme: () => {},
              setReducedMotion: () => {},
              setSound: () => {},
            },
          },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/world/:worldId/level/:levelId",
              element: createElement(GameFirstLevelPage),
            }),
          ),
        ),
      ),
    );

  beforeAll(async () => {
    await loadWorldLevelsAsync("world-01");
  });

  it("holds the dial back until the prediction is committed", () => {
    const html = levelPage(createFreshProgress(new Date()));
    expect(html).toContain("Field note 3 — not yet earned");
    expect(html).not.toContain("data-figure=");
  });

  it("renders the plate with the dial note once it is earned", () => {
    const html = levelPage(recordPrediction(createFreshProgress(new Date()), "w1-l1", 0, true));
    expect(html).toContain('data-figure="next-token-dial"');
  });
});
