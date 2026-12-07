/**
 * Loader + real-content invariant tests — M1-T5 (architecture §5.1/§5.4).
 * The real-content suite runs the same validator over the actual
 * content/ tree so `npm test` alone catches content breakage.
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM validation core shared with the CLI; no TS types ship with it.
import { parseRegisteredLabs, validateAll } from "../../../scripts/lib/content-core.mjs";
import { getLevel, getWorld, isPublishedWorld, levelsForWorld, loadLevels, loadLevelsAsync, loadPlacement, loadPrices, loadWorldLevelsAsync, loadWorlds, parseLevel, sortLevels } from "../../../src/content/loader";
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
    // World 4 is forthcoming AND its folder does not exist yet, so
    // its glob is empty and the load resolves to [].
    expect(await loadWorldLevelsAsync("world-04")).toEqual([]);
  });

  it("worlds.json declares the release scope: World 1 published, Worlds 2–6 forthcoming", () => {
    const worlds = loadWorlds();
    expect(worlds.map((w) => [w.id, w.releaseStatus])).toEqual([
      ["world-01", "published"],
      ["world-02", "forthcoming"],
      ["world-03", "forthcoming"],
      ["world-04", "forthcoming"],
      ["world-05", "forthcoming"],
      ["world-06", "forthcoming"],
    ]);
    expect(isPublishedWorld("world-01")).toBe(true);
    expect(isPublishedWorld("world-02")).toBe(false);
  });

  it("forthcoming worlds have content on disk but are excluded from loading", async () => {
    // Worlds 2–3 are fully written: 9 files each (8 levels + boss) sit
    // in their content folders…
    for (const folder of ["world-02-prompting", "world-03-rag"]) {
      const files = readdirSync(join(ROOT, "content", "worlds", folder)).filter((f) => f.endsWith(".json"));
      expect(files).toHaveLength(9);
    }
    // …but they are forthcoming, so the loader treats them exactly
    // like worlds with no content yet: nothing loads, nothing caches.
    expect(await loadWorldLevelsAsync("world-02")).toEqual([]);
    expect(await loadWorldLevelsAsync("world-03")).toEqual([]);
    expect(levelsForWorld("world-02")).toEqual([]);
    expect(getLevel("w2-l1")).toBeUndefined();
  });

  it("loadLevelsAsync loads every published world; the sync accessors then read the cache", async () => {
    const levels = await loadLevelsAsync();
    // Only World 1 is published in v1.0.0: 9 files (8 levels + boss).
    // Worlds 2–3 are written but forthcoming, so they contribute none.
    expect(levels).toHaveLength(9);
    expect(loadLevels()).toHaveLength(9);
    expect(levelsForWorld("world-01")).toHaveLength(9);
    expect(levelsForWorld("world-02")).toHaveLength(0);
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

  it("the real content tree passes the release gate (forthcoming worlds excluded)", () => {
    // Mirror the CLI exactly (scripts/validate-content.mjs): every
    // level file on disk, the real lab registry, release mode on.
    // Worlds 2–3 files exist and are fully validated for shape, but
    // their unregistered labs and pending fact-checks must surface as
    // warnings only — the release gate applies to published worlds.
    const worlds = JSON.parse(readFileSync(join(ROOT, "content", "worlds.json"), "utf8"));
    const prices = JSON.parse(readFileSync(join(ROOT, "content", "prices.json"), "utf8"));
    const placement = JSON.parse(readFileSync(join(ROOT, "content", "placement.json"), "utf8"));
    const levels: { data: unknown; file: string; folder: string }[] = [];
    const worldsDir = join(ROOT, "content", "worlds");
    for (const folder of readdirSync(worldsDir)) {
      for (const name of readdirSync(join(worldsDir, folder))) {
        if (!name.endsWith(".json")) continue;
        levels.push({
          data: JSON.parse(readFileSync(join(worldsDir, folder, name), "utf8")),
          file: `content/worlds/${folder}/${name}`,
          folder,
        });
      }
    }
    expect(levels).toHaveLength(27); // 9 per world × Worlds 1–3 on disk
    const registeredLabs = parseRegisteredLabs(readFileSync(join(ROOT, "src", "labs", "registry.ts"), "utf8"));
    const result = validateAll(
      { worlds, prices, placement, levels },
      { release: true, registeredLabs },
    ) as { errors: { rule: string; message: string }[]; warnings: { rule: string; message: string }[] };
    expect(result.errors).toEqual([]);
    // The forthcoming findings are still reported — as warnings that
    // name the world as forthcoming, never silently dropped.
    const labWarnings = result.warnings.filter((w) => w.rule === "lab-not-registered");
    expect(labWarnings).toHaveLength(18);
    expect(labWarnings.every((w) => w.message.includes("forthcoming"))).toBe(true);
    const factWarnings = result.warnings.filter((w) => w.rule === "factcheck-gate");
    expect(factWarnings).toHaveLength(18);
    expect(factWarnings.every((w) => w.message.includes("forthcoming"))).toBe(true);
  });
});
