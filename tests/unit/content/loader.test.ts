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

  it("worlds.json declares the release scope: all six worlds published", () => {
    const worlds = loadWorlds();
    expect(worlds.map((w) => [w.id, w.releaseStatus])).toEqual([
      ["world-01", "published"],
      ["world-02", "published"],
      ["world-03", "published"],
      ["world-04", "published"],
      ["world-05", "published"],
      ["world-06", "published"],
    ]);
    expect(isPublishedWorld("world-01")).toBe(true);
    expect(isPublishedWorld("world-02")).toBe(true);
    expect(isPublishedWorld("world-03")).toBe(true);
    expect(isPublishedWorld("world-04")).toBe(true);
    expect(isPublishedWorld("world-05")).toBe(true);
    expect(isPublishedWorld("world-06")).toBe(true);
  });

  it("published Worlds 2–6 load their full chunks (9 files each)", async () => {
    // Every world is fully written: 9 files each (8 levels + boss) sit
    // in their content folders…
    for (const folder of [
      "world-02-prompting",
      "world-03-rag",
      "world-04-agents",
      "world-05-production",
      "world-06-advanced",
    ]) {
      const files = readdirSync(join(ROOT, "content", "worlds", folder)).filter((f) => f.endsWith(".json"));
      expect(files).toHaveLength(9);
    }
    // …and since v1.2.0 they are all published, so the loader serves them.
    expect(await loadWorldLevelsAsync("world-02")).toHaveLength(9);
    expect(await loadWorldLevelsAsync("world-03")).toHaveLength(9);
    expect(await loadWorldLevelsAsync("world-04")).toHaveLength(9);
    expect(await loadWorldLevelsAsync("world-05")).toHaveLength(9);
    expect(await loadWorldLevelsAsync("world-06")).toHaveLength(9);
    expect(levelsForWorld("world-02")).toHaveLength(9);
    expect(getLevel("w2-l1")?.worldId).toBe("world-02");
    expect(getLevel("w3-boss")?.type).toBe("boss");
    expect(getLevel("w4-l1")?.worldId).toBe("world-04");
    expect(getLevel("w6-boss")?.type).toBe("boss");
  });

  it("loadLevelsAsync loads every published world; the sync accessors then read the cache", async () => {
    const levels = await loadLevelsAsync();
    // All six worlds are published in v1.2.0: 9 files each (8 levels + boss).
    expect(levels).toHaveLength(54);
    expect(loadLevels()).toHaveLength(54);
    expect(levelsForWorld("world-01")).toHaveLength(9);
    expect(levelsForWorld("world-02")).toHaveLength(9);
    expect(levelsForWorld("world-03")).toHaveLength(9);
    expect(levelsForWorld("world-04")).toHaveLength(9);
    expect(levelsForWorld("world-05")).toHaveLength(9);
    expect(levelsForWorld("world-06")).toHaveLength(9);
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

  it("the real content tree passes the release gate (all published worlds gated)", () => {
    // Mirror the CLI exactly (scripts/validate-content.mjs): every
    // level file on disk, the real lab registry, release mode on.
    // Since v1.2.0 all six worlds are published with registered labs
    // and signed-off fact-checks, so the release gate applies to them
    // in full — and produces no lab or fact-check findings at all.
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
    expect(levels).toHaveLength(54); // 9 per world × all six worlds on disk
    const registeredLabs = parseRegisteredLabs(readFileSync(join(ROOT, "src", "labs", "registry.ts"), "utf8"));
    const result = validateAll(
      { worlds, prices, placement, levels },
      { release: true, registeredLabs },
    ) as { errors: { rule: string; message: string }[]; warnings: { rule: string; message: string }[] };
    expect(result.errors).toEqual([]);
    // Every lab used by published content is registered and every
    // published file's fact-check is signed off: no findings remain.
    const labWarnings = result.warnings.filter((w) => w.rule === "lab-not-registered");
    expect(labWarnings).toHaveLength(0);
    const factWarnings = result.warnings.filter((w) => w.rule === "factcheck-gate");
    expect(factWarnings).toHaveLength(0);
    // Validating the full 54-file tree takes longer than the default
    // 5 s test timeout on this machine — the gate itself is unchanged.
  }, 30_000);
});

describe("loader hardening", () => {
  it("names the field and source for wrong-typed level fields", () => {
    expect(() => parseLevel({ ...makeLevel(), order: "1" }, "a.json")).toThrow(/a\.json field "order" must be a finite number, got string/);
    expect(() => parseLevel({ ...makeLevel(), hints: null }, "a.json")).toThrow(/"hints" must be an array, got null/);
    expect(() => parseLevel({ ...makeLevel(), worldId: "" }, "a.json")).toThrow(/"worldId" must be a non-empty string/);
    expect(() => parseLevel({ ...makeLevel(), concept: {} }, "a.json")).toThrow(/concept\.blocks/);
  });

  it("rejects malformed worlds index", async () => {
    const { parseWorldsIndex } = await import("../../../src/content/loader");
    expect(() => parseWorldsIndex({}, "w.json")).toThrow(/"worlds" array/);
    expect(() => parseWorldsIndex({ worlds: [{ id: "a" }] }, "w.json")).toThrow(/worlds\[0\] is missing string field "folder"/);
    const w = { id: "a", folder: "f", title: "t", order: 1 };
    expect(() => parseWorldsIndex({ worlds: [w, w] }, "w.json")).toThrow(/duplicate world id "a"/);
  });
});
