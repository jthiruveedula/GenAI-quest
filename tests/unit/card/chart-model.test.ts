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
  chartSeedFingerprint,
  chartTextSummary,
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
    // Total counts every world's declared route (v1.0.1 defect 3d):
    // 6 worlds × (5 spine + 3 fork) = 48 — forthcoming worlds show
    // their real totals even though their level files never load.
    // (v1.1.0: Worlds 1-3 published and loaded; the route-based total
    // is unchanged.) Charted stays 8: the fixture save completed W1.
    expect(model.levelsTotal).toBe(48);
    expect(model.worlds[0].passed).toBe(true);
    expect(model.worlds[0].levelsCharted).toBe(8);
    expect(model.routeInk).toBeCloseTo(1 / 6);
  });

  it("draws the token split from the lab's own precomputed GPT-2 pieces", () => {
    const split = w1Model().artefacts.tokenSplit;
    expect(split).not.toBeNull();
    // The richest example in the tokenizer level's lab config is the
    // sentence (10 pieces) — the first completed tokenizer lab's
    // richest authored example (L1's dial level, since v1.0.1
    // authored its real GPT-2 split; L2's code line is the fallback
    // when only L2 is complete).
    expect(split!.text).toBe("Tokenization is not the same as splitting words!");
    expect(split!.tokens).toHaveLength(10);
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

describe("v1.0.1 defect 3 — the chart agrees with itself", () => {
  /** A save with exactly the given levels' labs (+optionally challenges) done. */
  const progressWith = (
    entries: Record<string, { lab: boolean; challenge: boolean }>,
  ): ProgressV1 => {
    const base = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    const states: Record<string, LevelState> = {};
    for (const [id, e] of Object.entries(entries)) {
      states[id] = {
        status: e.challenge ? "completed" : "in-progress",
        labCompleted: e.lab,
        challengePassed: e.challenge,
        bestScore01: e.challenge ? 1 : 0,
        extrasBanked: false,
        attempts: e.challenge ? 1 : 0,
        completedAt: e.challenge ? "2026-12-06T00:00:00.000Z" : null,
        contentVersion: 1,
      };
    }
    return { ...base, levels: states };
  };

  it("3a: route ink equals charted/total — 1 of 48 inked at ~2%, never 0%", () => {
    const model = buildChartModel(
      progressWith({ "w1-l1": { lab: true, challenge: true } }),
      worlds,
      levels,
      "2026-12-07",
    );
    expect(model.levelsCharted).toBe(1);
    expect(model.levelsTotal).toBe(48);
    expect(model.routeInk).toBeCloseTo(1 / 48);
    const summary = chartTextSummary(model);
    expect(summary[1]).toBe("1 of 48 waypoints charted; the route is 2% inked.");
  });

  it("3b: a world with a charted waypoint is 'charting under way', not 'not charted'", () => {
    const model = buildChartModel(
      progressWith({ "w1-l1": { lab: true, challenge: true } }),
      worlds,
      levels,
      "2026-12-07",
    );
    expect(model.worlds[0].levelsCharted).toBe(1);
    const summary = chartTextSummary(model).join("\n");
    expect(summary).toContain("charting under way — 1 of 8 waypoints charted");
    expect(summary).not.toContain("The Token Coast (Foundations): not charted");
  });

  it("3c: completing ONLY the L1 dial lab surveys BOTH artefacts", () => {
    const model = buildChartModel(
      progressWith({ "w1-l1": { lab: true, challenge: true } }),
      worlds,
      levels,
      "2026-12-07",
    );
    const split = model.artefacts.tokenSplit;
    expect(split).not.toBeNull();
    expect(split!.text).toBe("Tokenization is not the same as splitting words!");
    expect(split!.tokens).toHaveLength(10);
    expect(split!.tokens.join("")).toBe(split!.text);
    const shape = model.artefacts.samplingShape;
    expect(shape).not.toBeNull();
    expect(shape!.prompt).toBe("The cat");
    const top = shape!.entries.reduce((a, b) => (b.probability > a.probability ? b : a));
    expect(top.token).toBe(" sat");
    expect(top.probability).toBeCloseTo(0.42);
  });

  it("3c: a tokenizer lab with no authored examples still surveys the bench split", () => {
    const model = buildChartModel(
      progressWith({ "w1-l3": { lab: true, challenge: false } }),
      worlds,
      levels,
      "2026-12-07",
    );
    const split = model.artefacts.tokenSplit;
    expect(split).not.toBeNull();
    expect(split!.text).toBe("Tokenization is not the same as splitting words!");
    expect(split!.tokens.length).toBeGreaterThan(5);
    expect(split!.tokens.join("")).toBe(split!.text);
  });

  it("3d: forthcoming worlds show their real route totals, never 0 of 0", () => {
    const model = buildChartModel(
      progressWith({ "w1-l1": { lab: true, challenge: true } }),
      worlds,
      levels,
      "2026-12-07",
    );
    for (const row of model.worlds) {
      expect(row.levelsTotal).toBe(8);
    }
    const summary = chartTextSummary(model).join("\n");
    expect(summary).not.toContain("of 0 waypoints");
  });
});

describe("share snapshot", () => {
  it("round-trips through the link encoding (seed travels as its fingerprint, L-04)", () => {
    const model = w1Model();
    const decoded = decodeChartSnapshot(encodeChartSnapshot(model));
    expect(decoded).toEqual({ ...model, seed: chartSeedFingerprint(model.seed) });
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

  it("never carries the raw seed in the snapshot (L-04 minimisation)", () => {
    const model = w1Model();
    const decoded = decodeChartSnapshot(encodeChartSnapshot(model));
    expect(decoded).not.toBeNull();
    // The raw seed embeds the save's exact creation timestamp and
    // per-level scores/attempts; the snapshot holds only the short
    // display fingerprint.
    expect(decoded!.seed).toBe(chartSeedFingerprint(model.seed));
    expect(decoded!.seed).toHaveLength(12);
    expect(decoded!.seed).not.toContain("2026-11-20");
    expect(decoded!.seed).not.toContain("gq-chart");
    expect(model.seed).toContain("2026-11-20T10:00:00.000Z");
  });
});

describe("hostile share payloads (security M-01)", () => {
  const encodeRaw = (value: unknown): string =>
    Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  const wrap = (model: unknown) => encodeRaw({ v: 1, model });
  const valid = (): Record<string, unknown> =>
    JSON.parse(JSON.stringify(w1Model())) as Record<string, unknown>;
  const artefactsOf = (m: Record<string, unknown>) =>
    m.artefacts as Record<string, unknown>;

  it("rejects a tokenSplit whose tokens are not an array of strings", () => {
    const m = valid();
    artefactsOf(m).tokenSplit = {
      text: "hello world",
      tokens: "hello world",
      sourceLabel: "x",
      levelTitle: "y",
    };
    expect(decodeChartSnapshot(wrap(m))).toBeNull();
    const m2 = valid();
    (artefactsOf(m2).tokenSplit as Record<string, unknown>).tokens = ["ok", 42];
    expect(decodeChartSnapshot(wrap(m2))).toBeNull();
  });

  it("rejects a samplingShape whose entries are malformed or out of range", () => {
    const m = valid();
    artefactsOf(m).samplingShape = { prompt: "p", levelTitle: "t", entries: "nope" };
    expect(decodeChartSnapshot(wrap(m))).toBeNull();
    const m2 = valid();
    (artefactsOf(m2).samplingShape as Record<string, unknown>).entries = [
      { token: " the", probability: 1.5 },
    ];
    expect(decodeChartSnapshot(wrap(m2))).toBeNull();
    const m3 = valid();
    (artefactsOf(m3).samplingShape as Record<string, unknown>).entries = [
      { token: " the", probability: "0.5" },
    ];
    expect(decodeChartSnapshot(wrap(m3))).toBeNull();
  });

  it("rejects a bossRecall with a string score or an unknown grade", () => {
    const m = valid();
    (artefactsOf(m).bossRecall as Record<string, unknown>).score01 = "0.8";
    expect(decodeChartSnapshot(wrap(m))).toBeNull();
    const m2 = valid();
    (artefactsOf(m2).bossRecall as Record<string, unknown>).grade = "Z";
    expect(decodeChartSnapshot(wrap(m2))).toBeNull();
  });

  it("rejects non-string contour entries and an out-of-range routeInk", () => {
    const m = valid();
    m.contourPaths = ["M0,0", 12345];
    expect(decodeChartSnapshot(wrap(m))).toBeNull();
    const m2 = valid();
    m2.routeInk = 2;
    expect(decodeChartSnapshot(wrap(m2))).toBeNull();
  });

  it("rejects thousands of world rows and oversized payloads without throwing", () => {
    const m = valid();
    const row = (m.worlds as unknown[])[0];
    m.worlds = Array.from({ length: 5000 }, () => row);
    expect(decodeChartSnapshot(wrap(m))).toBeNull();
    expect(decodeChartSnapshot("A".repeat(60_000))).toBeNull();
    const big = valid();
    big.coastlinePath = "M" + "1,1 ".repeat(20_000);
    expect(decodeChartSnapshot(wrap(big))).toBeNull();
  });

  it("still accepts a well-formed snapshot with null artefacts", () => {
    const fresh = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    const model = buildChartModel(fresh, worlds, levels, "2026-12-06");
    const decoded = decodeChartSnapshot(encodeChartSnapshot(model));
    expect(decoded).toEqual({ ...model, seed: chartSeedFingerprint(model.seed) });
    expect(decoded!.artefacts.tokenSplit).toBeNull();
  });
});

describe("chart text alternative (a11y M-2)", () => {
  it("says everything the chart draws, from the same model", () => {
    const text = chartTextSummary(w1Model()).join("\n");
    expect(text).toContain("Rank Surveyor, 780 lifetime XP.");
    expect(text).toContain("World 1, The Token Coast");
    expect(text).toContain("Gatekeeper passed");
    expect(text).toContain("Tokenization is not the same as splitting words!");
    expect(text).toContain("10 pieces");
    expect(text).toContain("%");
    expect(text).toContain("80% of the fault set");
    expect(text).toContain("survey grade");
  });

  it("is honest for a fresh chart", () => {
    const fresh = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    const text = chartTextSummary(buildChartModel(fresh, worlds, levels, "2026-12-06")).join("\n");
    expect(text).toContain("Token split: not yet surveyed.");
    expect(text).toContain("Gatekeeper recall: no Gatekeeper faced yet.");
  });
});
