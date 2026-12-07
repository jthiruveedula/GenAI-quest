/**
 * The Chart SVG master (M1-T10) — SSR smoke: the master renders the
 * model it is given (rank, artefacts, recall, generated coastline),
 * and a fresh chart says "not yet surveyed" instead of inventing
 * artefacts.
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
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
import { buildChartModel } from "../../../src/features/card/chart-model";
import { ChartSvg } from "../../../src/features/card/ChartSvg";

const ssr = (el: ReactElement): string =>
  renderToString(el).replace(/<!-- -->/g, "");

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

describe("ChartSvg", () => {
  it("renders a World-1-complete chart with real artefacts", () => {
    const base = createFreshProgress(new Date("2026-11-20T10:00:00.000Z"));
    const states: Record<string, LevelState> = {};
    for (const level of levels.filter((l) => l.worldId === "world-01")) {
      states[level.id] = passed(level.type === "boss" ? 0.8 : 1);
    }
    const progress: ProgressV1 = {
      ...base,
      xp: 780,
      lifetimeXp: 780,
      levels: states,
      bossesPassed: ["world-01"],
    };
    const model = buildChartModel(progress, worlds, levels, "2026-12-06");
    const html = ssr(createElement(ChartSvg, { model }));
    expect(html).toContain("Your Chart of Latent Space");
    expect(html).toContain("Surveyor");
    expect(html).toContain("The Token Coast");
    expect(html).toContain("GATEKEEPER PASSED — SEAL EARNED");
    expect(html).toContain("TOKEN SPLIT");
    expect(html).toContain("10 PIECES");
    expect(html).toContain("GATEKEEPER RECALL");
    expect(html).toContain("80% FAULT SET");
    expect(html).toContain(model.coastlinePath.slice(0, 24));
  });

  it("carries the full text alternative in its <desc> (a11y M-2)", () => {
    const base = createFreshProgress(new Date("2026-11-20T10:00:00.000Z"));
    const states: Record<string, LevelState> = {};
    for (const level of levels.filter((l) => l.worldId === "world-01")) {
      states[level.id] = passed(level.type === "boss" ? 0.8 : 1);
    }
    const progress: ProgressV1 = {
      ...base,
      xp: 780,
      lifetimeXp: 780,
      levels: states,
      bossesPassed: ["world-01"],
    };
    const model = buildChartModel(progress, worlds, levels, "2026-12-06");
    const html = ssr(createElement(ChartSvg, { model }));
    expect(html).toContain("<desc>");
    expect(html).toContain("World 1, The Token Coast");
    expect(html).toContain("Gatekeeper passed");
    expect(html).toContain("80% of the fault set");
    // The printed seed line is the fingerprint, never the raw seed
    // (which embeds the save's creation timestamp).
    expect(html).not.toContain("gq-chart:");
    expect(html).not.toContain("2026-11-20T10:00:00.000Z");
  });

  it("a fresh chart invents nothing", () => {
    const fresh = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    const model = buildChartModel(fresh, worlds, levels, "2026-12-06");
    const html = ssr(createElement(ChartSvg, { model }));
    expect(html).toContain("TOKEN SPLIT — NOT YET SURVEYED");
    expect(html).toContain("NO GATEKEEPER FACED YET");
    expect(html).toContain("Novice Mapper");
    // The coastline credit is honest when nothing is surveyed yet:
    // the line is sketched from the seed, not "generated from" labs.
    expect(html).toContain("COASTLINE SKETCHED FROM THE SEED");
    expect(html).not.toContain("COASTLINE GENERATED FROM YOUR TOKEN SPLIT + WHEEL");
  });

  it("v1.0.1 defect 3: one charted waypoint — status, counts and credit agree", () => {
    const base = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    const progress: ProgressV1 = {
      ...base,
      levels: {
        "w1-l1": {
          status: "completed",
          labCompleted: true,
          challengePassed: true,
          bestScore01: 1,
          extrasBanked: false,
          attempts: 1,
          completedAt: "2026-12-06T00:00:00.000Z",
          contentVersion: 1,
        },
      },
    };
    const model = buildChartModel(progress, worlds, levels, "2026-12-07");
    const html = ssr(createElement(ChartSvg, { model }));
    expect(html).toContain("CHARTING UNDER WAY");
    expect(html).toContain("1/48 WAYPOINTS");
    // Both artefacts surveyed from the single dial lab; the credit
    // names the split that actually drew the coastline.
    expect(html).not.toContain("TOKEN SPLIT — NOT YET SURVEYED");
    expect(html).not.toContain("SAMPLING WHEEL — NOT YET SURVEYED");
    expect(html).toContain("COASTLINE GENERATED FROM YOUR TOKEN SPLIT");
  });
});
