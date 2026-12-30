/**
 * Shared structure builder tests (shell follow-up) — the fork-aware
 * builder in src/routes/structure.ts is now the ONE derivation of the
 * engine's QuestStructure: these pin its M1-16 fork fields against the
 * REAL World 1 content, prove the player's buildPlayerStructure is the
 * same builder (no duplicate logic left to drift), and exercise the
 * boss gate-state counts the map + world page render.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import {
  getLevel,
  levelsForWorld,
  loadWorldLevelsAsync,
  loadWorlds,
} from "../../../src/content/loader";
import type { Level } from "../../../src/content/types";
import { completeLab, isBossAttemptable } from "../../../src/engine";
import type { QuestStructure } from "../../../src/engine";
import { buildPlayerStructure } from "../../../src/components/player/player-lib";
import {
  bossGateState,
  buildStructure,
  buildStructureFrom,
  nextObjective,
} from "../../../src/routes/structure";
import {
  createFreshProgress,
  type ProgressV1,
} from "../../../src/storage/progress";

const SPINE = ["w1-l1", "w1-l2", "w1-l4", "w1-l5", "w1-l6"];
const FORK = ["w1-l3", "w1-l7", "w1-l8"];

let byWorld: Record<string, Level[]>;
let structure: QuestStructure;

beforeAll(async () => {
  await loadWorldLevelsAsync("world-01");
  byWorld = {};
  for (const w of loadWorlds()) byWorld[w.id] = levelsForWorld(w.id);
  structure = buildStructureFrom(loadWorlds(), byWorld);
});

const fresh = (): ProgressV1 =>
  createFreshProgress(new Date("2026-12-06T00:00:00.000Z"));

const chartLab = (p: ProgressV1, id: string): ProgressV1 => {
  const level = getLevel(id);
  if (!level) throw new Error(`missing level ${id}`);
  return completeLab(p, id, level.contentVersion).progress;
};

describe("buildStructureFrom — M1-16 fork fields from real content", () => {
  it("keeps all six worlds in order, so the unlock chain indices are right", () => {
    expect(structure.map((w) => w.worldId)).toEqual([
      "world-01",
      "world-02",
      "world-03",
      "world-04",
      "world-05",
      "world-06",
    ]);
  });

  it("world-01 lists every regular level in content order, boss aside", () => {
    const w1 = structure.find((w) => w.worldId === "world-01");
    expect(w1?.levelIds).toEqual([
      "w1-l1",
      "w1-l2",
      "w1-l3",
      "w1-l4",
      "w1-l5",
      "w1-l6",
      "w1-l7",
      "w1-l8",
    ]);
    expect(w1?.bossLevelId).toBe("w1-boss");
  });

  it("world-01 declares the spine (role-derived, content order)", () => {
    const w1 = structure.find((w) => w.worldId === "world-01");
    expect(w1?.spineLevelIds).toEqual(SPINE);
  });

  it("world-01 declares the fork group with the worlds.json route quota", () => {
    const w1 = structure.find((w) => w.worldId === "world-01");
    expect(w1?.fork).toEqual({ levelIds: FORK, required: 2 });
  });

  it("world-01 stamps the Surveyor's Shortcut waypoint (w1-l2)", () => {
    const w1 = structure.find((w) => w.worldId === "world-01");
    expect(w1?.shortcutLevelIds).toEqual(["w1-l2"]);
  });

  it("a world with no loaded content declares no fork fields (legacy chain)", () => {
    const w2 = structure.find((w) => w.worldId === "world-02");
    expect(w2?.levelIds).toEqual([]);
    expect(w2?.spineLevelIds).toBeUndefined();
    expect(w2?.fork).toBeUndefined();
    expect(w2?.shortcutLevelIds).toBeUndefined();
  });

  it("is the same builder the player consumes (dedupe guard)", () => {
    expect(buildPlayerStructure(loadWorlds(), byWorld)).toEqual(structure);
  });

  it("buildStructure() over the loader cache agrees with the pure core", () => {
    expect(buildStructure()).toEqual(structure);
  });
});

describe("bossGateState — the counts map + world page render", () => {
  it("fresh progress: gate closed, nothing charted", () => {
    const gate = bossGateState(fresh(), structure, "world-01");
    expect(gate).toEqual({
      forked: true,
      passed: false,
      attemptable: false,
      spineCharted: 0,
      spineTotal: 5,
      forkCharted: 0,
      forkTotal: 3,
      forkRequired: 2,
    });
  });

  it("spine + only one fork branch charted: gate still closed", () => {
    let p = fresh();
    for (const id of [...SPINE, "w1-l3"]) p = chartLab(p, id);
    const gate = bossGateState(p, structure, "world-01");
    expect(gate?.spineCharted).toBe(5);
    expect(gate?.forkCharted).toBe(1);
    expect(gate?.attemptable).toBe(false);
    expect(isBossAttemptable(p, structure, "world-01")).toBe(false);
  });

  it("spine + the fork quota charted: gate open, engine agrees", () => {
    let p = fresh();
    for (const id of [...SPINE, "w1-l3", "w1-l7"]) p = chartLab(p, id);
    const gate = bossGateState(p, structure, "world-01");
    expect(gate?.forkCharted).toBe(2);
    expect(gate?.attemptable).toBe(true);
    expect(isBossAttemptable(p, structure, "world-01")).toBe(true);
  });

  it("unknown world yields null, not a fabricated gate", () => {
    expect(
      bossGateState(fresh(), structure, "world-99"),
    ).toBeNull();
  });
});

describe("map + world page migration (source pins)", () => {
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const read = (rel: string): string =>
    readFileSync(join(ROOT, rel), "utf8");
  const map = read("src/routes/MapHome.tsx");
  const world = read("src/routes/WorldPage.tsx");

  it("MapHome awaits the async loader before reading the cache", () => {
    expect(map).toContain("loadLevelsAsync()");
    // Static chart first frame renders while loading (no text swap, no CLS).
    expect(map).toContain('aria-busy="true"');
  });

  it("WorldPage awaits its world's chunk before reading the cache", () => {
    expect(world).toContain("loadWorldLevelsAsync(worldId)");
    expect(world).toContain('role="status"');
    expect(world).toContain("Unrolling the chart…");
  });

  it("both render the fork structure + gate state from the shared builder", () => {
    for (const page of [map, world]) {
      expect(page).toContain("worldPartition");
      expect(page).toContain("bossGateState");
      expect(page).toContain("Side surveys — fork branches");
      expect(page).toContain("buildStructure()");
    }
  });

  it("both player pages consume the shared builder, not the duplicate", () => {
    for (const rel of [
      "src/pages/LevelPlayerPage.tsx",
      "src/pages/BossPlayerPage.tsx",
    ]) {
      const page = read(rel);
      // Code-review fix (M-2): the pages call the shared
      // buildStructure() directly — the byte-identical local
      // currentStructure() wrappers that re-implemented it over
      // buildStructureFrom are deleted, and the player-lib delegate
      // is not used either.
      expect(page).toContain("buildStructure()");
      expect(page).not.toContain("currentStructure");
      expect(page).not.toContain("buildPlayerStructure");
    }
  });
});

describe("nextObjective — what the home map points at", () => {
  const chartAll = (ids: readonly string[]) => ids.reduce(chartLab, fresh());

  it("starts a fresh save on the first waypoint", () => {
    expect(nextObjective(fresh(), structure)).toEqual({
      kind: "level",
      worldId: "world-01",
      levelId: "w1-l1",
    });
  });

  it("returns the next waypoint mid-world", () => {
    const p = chartAll(["w1-l1", "w1-l2"]);
    for (const id of ["w1-l1", "w1-l2"]) {
      p.levels[id] = { ...p.levels[id], challengePassed: true, status: "completed" };
    }
    expect(nextObjective(p, structure)).toEqual({
      kind: "level",
      worldId: "world-01",
      levelId: "w1-l4",
    });
  });

  it("returns the gate when every level is done and the boss stands", () => {
    expect(nextObjective(chartAll([...SPINE, ...FORK]), structure)).toEqual({
      kind: "gate",
      worldId: "world-01",
    });
  });

  it("returns the gate on spine plus 2 forks — the third branch is optional", () => {
    expect(nextObjective(chartAll([...SPINE, ...FORK.slice(0, 2)]), structure)).toEqual({
      kind: "gate",
      worldId: "world-01",
    });
  });

  it("sends the learner back to a passed waypoint whose lab was never worked", () => {
    const p = chartAll([...SPINE, ...FORK.slice(0, 2)]);
    const skipped = SPINE[1];
    for (const id of Object.keys(p.levels)) {
      p.levels[id] = { ...p.levels[id], challengePassed: true, status: "completed" };
    }
    p.levels[skipped] = { ...p.levels[skipped], labCompleted: false };
    expect(nextObjective(p, structure)).toEqual({
      kind: "level",
      worldId: "world-01",
      levelId: skipped,
    });
  });

  it("returns complete only once every Gatekeeper has fallen", () => {
    const all = loadWorlds().map((w) => w.id);
    expect(nextObjective({ ...fresh(), bossesPassed: all }, structure)).toEqual({
      kind: "complete",
    });
    expect(
      nextObjective({ ...fresh(), bossesPassed: all.slice(0, -1) }, structure),
    ).not.toEqual({ kind: "complete" });
  });
});
