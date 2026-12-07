/**
 * The Chart model (M1-T10 / panel M1-11): one generative master.
 * Proves the acceptance lines: a World-1-complete save renders a
 * real, correct Chart (artefacts from the learner's actual lab
 * content + recorded boss score), the coastline is deterministic
 * per save, two different saves draw visibly different coastlines,
 * and the share snapshot round-trips while garbage is rejected.
 */

import { beforeAll, describe, expect, it } from "vitest";
import {
  loadLevels,
  loadLevelsAsync,
  loadWorlds,
  type Level,
  type WorldInfo,
} from "../../../src/content/loader";
import {
  createFreshProgress,
  type LevelState,
  type ProgressV1,
} from "../../../src/storage/progress";
import {
  buildChartModel,
  chartSeed,
  decodeChartSnapshot,
  encodeChartSnapshot,
  type ChartModel,
} from "../../../src/features/card/chart-model";

let worlds: WorldInfo[];
let levels: Level[];

beforeAll(async () => {
  await loadLevelsAsync();
  worlds = loadWorlds();
  levels = loadLevels();
});

const passed = (score01: number): LevelState => ({
  status: "completed",
  labCompleted: true,
  challengePassed: true,
  bestScore01: score01,
  extrasBanked: false,
  attempts: 1,
  completedAt: "2026-12-05T00:00:00.000Z",
  contentVersion: 1,
});

function worldOneComplete(createdAt: string): ProgressV1 {
  const base = createFreshProgress(new Date(createdAt));
  const states: Record<string, LevelState> = {};
  for (const level of levels.filter((l) => l.worldId === "world-01")) {
    states[level.id] = passed(level.type === "boss" ? 0.8 : 1);
  }
  return {
    ...base,
    createdAt,
    xp: 780,
    lifetimeXp: 780,
    levels: states,
    bossesPassed: ["world-01"],
  };
}

const w1Model = (): ChartModel =>
  buildChartModel(
    worldOneComplete("2026-11-20T10:00:00.000Z"),
    worlds,
    levels,
    "2026-12-06",
  );

describe("World-1-complete chart", () => {
  it("carries the real progress summary", () => {
    const model = w1Model();
    expect(model.rankName).toBe("Surveyor");
    expect(model.lifetimeXp).toBe(780);
    expect(model.levelsCharted).toBe(8);
    // Total counts every loaded world's levels: Worlds 1–3 are
    // published (8 levels each), so 24 — was 8 when only World 1
    // existed. Charted stays 8: the fixture save completed World 1.
    expect(model.levelsTotal).toBe(24);
    expect(model.worlds[0].passed).toBe(true);
    expect(model.worlds[0].levelsCharted).toBe(8);
    expect(model.routeInk).toBeCloseTo(1 / 6);
  });

  it("draws the token split from the lab's own precomputed GPT-2 pieces", () => {
    const split = w1Model().artefacts.tokenSplit;
    expect(split).not.toBeNull();
    // The richest example in the tokenizer level's lab config is the
    // code line (11 pieces) — a split the Sorting Machine itself
    // produces for that sentence.
    expect(split!.text).toBe("def tokenize(text): return text.split()");
    expect(split!.tokens).toHaveLength(11);
    expect(split!.tokens.join("")).toBe(split!.text);
  });

  it("draws the sampling wheel's distribution shape from its candidate vector", () => {
    const shape = w1Model().artefacts.samplingShape;
    expect(shape).not.toBeNull();
    const total = shape!.entries.reduce((n, e) => n + e.probability, 0);
    expect(total).toBeCloseTo(1, 6);
    expect(shape!.entries.length).toBeGreaterThanOrEqual(3);
  });

  it("reports the boss recall figure the save actually recorded", () => {
    const recall = w1Model().artefacts.bossRecall;
    expect(recall).not.toBeNull();
    expect(recall!.score01).toBe(0.8);
    expect(recall!.territoryName).toBe("The Token Coast");
  });

  it("keeps the coastline inside its band, clear of the artefact rows", () => {
    const model = w1Model();
    const ys = [...model.coastlinePath.matchAll(/[ML][\d.]+,([\d.]+)/g)].map(
      (m) => Number(m[1]),
    );
    expect(ys.length).toBeGreaterThan(10);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(1090);
    expect(Math.max(...ys)).toBeLessThanOrEqual(1150);
    for (const contour of model.contourPaths) {
      const cys = [...contour.matchAll(/[ML][\d.]+,([\d.]+)/g)].map((m) =>
        Number(m[1]),
      );
      expect(Math.max(...cys)).toBeLessThanOrEqual(1186);
    }
  });
});

describe("generative coastline (M1-11 acceptance)", () => {
  it("is deterministic: the same save draws the same coastline twice", () => {
    const a = buildChartModel(worldOneComplete("2026-11-20T10:00:00.000Z"), worlds, levels);
    const b = buildChartModel(worldOneComplete("2026-11-20T10:00:00.000Z"), worlds, levels);
    expect(a.coastlinePath).toBe(b.coastlinePath);
    expect(a.seed).toBe(chartSeed(worldOneComplete("2026-11-20T10:00:00.000Z")));
  });

  it("two different saves draw visibly different coastlines", () => {
    const a = buildChartModel(worldOneComplete("2026-11-20T10:00:00.000Z"), worlds, levels);
    const b = buildChartModel(worldOneComplete("2026-09-01T08:30:00.000Z"), worlds, levels);
    expect(a.coastlinePath).not.toBe(b.coastlinePath);
  });

  it("a fresh chart is honest: no artefacts, nothing inked", () => {
    const fresh = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    const model = buildChartModel(fresh, worlds, levels, "2026-12-06");
    expect(model.artefacts.tokenSplit).toBeNull();
    expect(model.artefacts.samplingShape).toBeNull();
    expect(model.artefacts.bossRecall).toBeNull();
    expect(model.routeInk).toBe(0);
    expect(model.levelsCharted).toBe(0);
    expect(model.coastlinePath).toMatch(/^M/);
  });
});

describe("share snapshot", () => {
  it("round-trips through the link encoding", () => {
    const model = w1Model();
    const decoded = decodeChartSnapshot(encodeChartSnapshot(model));
    expect(decoded).toEqual(model);
  });

  it("rejects garbage, foreign JSON, and newer snapshot versions", () => {
    expect(decodeChartSnapshot("not-a-snapshot")).toBeNull();
    expect(decodeChartSnapshot("")).toBeNull();
    const foreign = Buffer.from(JSON.stringify({ hello: "world" }), "utf8")
      .toString("base64url");
    expect(decodeChartSnapshot(foreign)).toBeNull();
    const v2 = Buffer.from(
      JSON.stringify({ v: 2, model: w1Model() }),
      "utf8",
    ).toString("base64url");
    expect(decodeChartSnapshot(v2)).toBeNull();
  });
});
