/**
 * Loader + real-content invariant tests — M1-T5 (architecture §5.1/§5.4).
 * The real-content suite runs the same validator over the actual
 * content/ tree so `npm test` alone catches content breakage.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM validation core shared with the CLI; no TS types ship with it.
import { validateAll } from "../../../scripts/lib/content-core.mjs";
import { getLevel, getWorld, levelsForWorld, loadLevels, loadLevelsAsync, loadPlacement, loadPrices, loadWorldLevelsAsync, loadWorlds, parseLevel, sortLevels } from "../../../src/content/loader";
import type { Level } from "../../../src/content/types";
import { GOOD_OPTIONS, makeLevel } from "./fixtures";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

describe("loader sorting", () => {
  it("sorts by world, then order, without mutating the input", () => {
    const a = makeLevel({ id: "w1-l2", order: 2 });
    const b = makeLevel({ id: "w1-l1", order: 1 });
    const c = makeLevel({ id: "w2-l1", worldId: "world-02", order: 1 });
    const boss = makeLevel({ id: "w1-boss", order: 3, type: "boss" });
    const input = [c, boss, a, b];
    const sorted = sortLevels(input as Level[]);
    expect(sorted.map((l) => l.id)).toEqual(["w1-l1", "w1-l2", "w1-boss", "w2-l1"]);
    expect(input.map((l) => l.id)).toEqual(["w2-l1", "w1-boss", "w1-l2", "w1-l1"]);
  });
});

describe("parseLevel guard", () => {
  it("accepts a well-formed level", () => {
    expect(parseLevel(makeLevel(), "fixture.json").id).toBe("w1-l1");
  });

  it("rejects a non-object", () => {
    expect(() => parseLevel("nope", "x.json")).toThrow(/not a level object/);
  });

  it("rejects an unknown schemaVersion", () => {
    expect(() => parseLevel({ ...makeLevel(), schemaVersion: 2 }, "x.json")).toThrow(/schemaVersion 2/);
  });

  it("rejects a level missing a required field", () => {
    const bad: Partial<Level> = makeLevel();
    delete bad.title;
    expect(() => parseLevel(bad, "x.json")).toThrow(/missing required field "title"/);
  });
});

describe("real content tree", () => {
  it("loadWorlds returns the six worlds in order", () => {
    const worlds = loadWorlds();
    expect(worlds.map((w) => w.id)).toEqual([
      "world-01", "world-02", "world-03", "world-04", "world-05", "world-06",
    ]);
    expect(getWorld("world-01")?.bossTitle).toBe("The Broken Chatbot Budget");
  });

  it("loadPrices returns the (empty) seed table — no invented prices", () => {
    expect(loadPrices().prices).toEqual([]);
  });

  it("loadWorldLevelsAsync loads only World 1's chunk (9 files: 8 levels + boss)", async () => {
    const levels = await loadWorldLevelsAsync("world-01");
    expect(levels).toHaveLength(9);
    expect(levels.every((l) => l.worldId === "world-01")).toBe(true);
    expect(levels[0].id).toBe("w1-l1");
    expect(levels[levels.length - 1].id).toBe("w1-boss");
  });

  it("loadWorldLevelsAsync returns [] for a world with no content yet", async () => {
    // Worlds 1–3 have published content; world-04's folder does not
    // exist yet, so its glob is empty and the load resolves to [].
    expect(await loadWorldLevelsAsync("world-04")).toEqual([]);
  });

  it("loadLevelsAsync loads every world; the sync accessors then read the cache", async () => {
    const levels = await loadLevelsAsync();
    // Worlds 1–3 published: 9 files (8 levels + boss) per world.
    expect(levels).toHaveLength(27);
    expect(loadLevels()).toHaveLength(27);
    expect(levelsForWorld("world-01")).toHaveLength(9);
    expect(levelsForWorld("world-02")).toHaveLength(9);
    expect(getLevel("w1-boss")?.type).toBe("boss");
  });

  it("loadPlacement returns the current placement file (v2 since the M1-15 restructure)", () => {
    const placement = loadPlacement();
    expect(placement.schemaVersion).toBe(2);
    expect(placement.items.filter((i) => i.kind === "mini-lab")).toHaveLength(5);
    expect(placement.bands).toHaveLength(5);
  });

  it("the real worlds.json + prices.json pass full validation", () => {
    const worlds = JSON.parse(readFileSync(join(ROOT, "content", "worlds.json"), "utf8"));
    const prices = JSON.parse(readFileSync(join(ROOT, "content", "prices.json"), "utf8"));
    const { errors } = validateAll({ worlds, prices, levels: [] }, GOOD_OPTIONS) as {
      errors: { rule: string }[];
    };
    expect(errors).toEqual([]);
  });
});
